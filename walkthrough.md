# Security Summary

**Reviewed Files**: 28
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Missing Sign-In & Ownership Checks | `server.ts` | 183–580 | Relay endpoints for venue live state (`PUT /api/venue-live/:barId`), local audio upload (`PUT /api/local-audio/:barId/:trackId`), and TV pairing (`POST /api/tv-pairing/pair`, `DELETE /api/tv-pairing/:code`) accepted unauthenticated requests and trusted client-supplied `operatorUid` values. | High | Fixed | Added Firebase ID token signature verification (RS256 against Google public certificates), verified venue owner/staff/SuperAdmin authorization via Firestore REST using the caller's token, issued a random `tvSecret` for pairing session cleanup, and updated client callers to send `Authorization: Bearer` tokens. |
| Forged Voter Identity on Quiz Votes | `server.ts` | 530–583 | `POST /api/venue-live/:barId/quiz-vote` accepted an arbitrary `uid` in the JSON body, allowing repeated votes by changing `uid`. | Medium | Fixed | Required a valid Firebase ID token on `quiz-vote` and derived the voter's `uid` strictly from the verified token (`user.uid`). |
| Unvalidated Relay Payloads | `server.ts` | 162–355 | `PUT /api/venue-live/:barId` stored raw `menu`, `quiz`, `social`, and `tvBackup` JSON objects without field validation, bounds, or URL protocol checks, and `PUT /api/local-audio` accepted any `audio/*` content type. | Medium | Fixed | Added strict server-side sanitizers (`sanitizeServerMenuPayload`, `sanitizeServerQuizPayload`, `sanitizeServerSocialPayload`, `sanitizeServerTvBackupPayload`), enforced an explicit audio MIME allowlist, and added `X-Content-Type-Options: nosniff` on `/api/*` and `/api/youtube/search`. |
| SVG Data URI Script Surface | `server.ts`, `src/services/venueExtensionsService.ts`, `firestore.rules` | 150, 630, 113 | `barLogoUrl` accepted `data:image/svg+xml;base64,...` URIs, which can carry embedded scripts or event handlers. | Medium | Fixed | Removed `svg+xml` from logo URL allowlists across server, client, and Firestore rules; uploaded SVG logos are now rasterized on canvas into WebP/PNG before saving. |
| DOM `innerHTML` HTML-Entity Decoding | `src/services/youtubeSearch.ts`, `src/components/YouTubePlayer.tsx` | 31, 133 | `decodeEntities` parsed API strings via `textarea.innerHTML`, and `YouTubePlayer` cleared its mount container with `innerHTML = ''`. | Medium | Fixed | Replaced `decodeEntities` with a pure string/numeric entity decoder and switched `YouTubePlayer` container cleanup to `replaceChildren()`. |
| Unvalidated Dynamic Image & Video URLs | `firestore.rules`, `src/components/TrackArtwork.tsx`, `src/components/client/ClientYouTubeTab.tsx`, `src/components/HeroGabonShowcase.tsx`, `src/services/clientRequestService.ts`, `src/services/mizikiEngine.ts`, `src/services/regieQueueService.ts` | 105–230, 99, 87, 78, 254, 43, 112 | Track `thumbnailUrl`, social/config URLs, and `VITE_HERO_VIDEO_URL` only checked string length without enforcing `http:`/`https:` protocols. | Medium | Fixed | Enforced `http:`/`https:` URL parsing on client, server, and Firestore rules (`^https?://.*`), and restricted `VITE_HERO_VIDEO_URL` to `http(s):` or local `/` paths. |
| Loose Quiz Vote Validation in Database Rules | `firestore.rules` | 450, 1029 | Quiz rules only validated `options[0]` shape and allowed a client quiz vote batch to modify any element of `options` as long as array length stayed equal. | Medium | Fixed | Added `isValidQuizOption` checks across all 2–4 quiz options and `isQuizOptionVoteStepValid` so a client vote can only increment `votes` by `+1` on the exact `optionIndex` recorded in `quizVotes` while keeping `id` and `label` unchanged. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `api/youtube/search.ts`, `.env.example` | Server `YOUTUBE_API_KEY` is read strictly from `process.env` on backend routes and never shipped in the client bundle; `VITE_YOUTUBE_API_KEY` is optional only for HTTP-referrer-restricted static hosting. |
| Owner Email PII Isolation | `firestore.rules`, `src/services/mizikiEngine.ts` | Venue owner email addresses are stored in `bars/{barId}/private/owner` and readable only by the venue owner, assigned staff, or SuperAdmin—never in public `bars/{barId}` documents. |
| Safe External Links | `src/components/SocialAndShare.tsx`, `src/components/client/ClientSocialLoyaltyCard.tsx`, `src/components/client/ClientBarMenuModal.tsx` | Share links use `encodeURIComponent` with hardcoded `https://` targets and `rel="noopener noreferrer"`; WhatsApp menu orders strip non-digits to build `https://wa.me/<digits>`. |
| TV Audio Playback Access | `server.ts`, `src/pages/TvScreenView.tsx` | Public `GET`/`HEAD` on `/api/local-audio/:barId/:trackId` and `GET /api/venue-live/:barId` remain accessible to paired Smart TVs with strict ID regexes (`^[a-z0-9-]{2,64}$`), `nosniff`, and bounded 25 MB / 120 MB LRU memory limits. |
| Operator Bar Listing Guard | `src/pages/RegieDJView.tsx`, `src/pages/WorkspaceView.tsx`, `src/pages/TvScreenView.tsx` | Verifies SuperAdmin, active staff account, or verified email before querying `bars` so unverified sessions never trigger unauthorized list queries. |

## PoC Verification

### Unauthenticated Venue Relay & TV Pairing Takeover
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication & Ownership Check |
| Impact | High |
| Affected File | `server.ts:440-780` |
| Test Scenario | Unauthenticated `PUT /api/venue-live/le-mbolo-lounge` with `{"tvTheme":"gold"}` or `POST /api/tv-pairing/pair` with forged `{"code":"123456","barId":"le-mbolo-lounge","operatorUid":"victim-uid"}` |

#### How It Was Fixed
Added cryptographic Firebase ID token verification (`verifyFirebaseIdToken`) and Firestore REST ownership verification (`verifyBarOperatorAccess`) to every mutating relay and pairing route, while issuing a per-session `tvSecret` for pairing cleanup.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `PUT /api/venue-live/le-mbolo-lounge` enters handler at `server.ts:660` | Route extracts `Authorization` header |
| 2 | `verifyFirebaseIdToken(req)` checks `Bearer <token>`, RS256 signature, audience, issuer, and expiration (`server.ts:75-134`) | Missing or forged token returns `null` -> HTTP `401 AUTH_REQUIRED` |
| 3 | Non-owner signed-in token reaches `verifyBarOperatorAccess(user, barId)` (`server.ts:165-225`) | Checks `superadmins/{uid}`, active `staffAccounts/{uid}`, and `bars/{barId}.ownerUid`; returns `false` -> HTTP `403 FORBIDDEN` |

#### Conclusion
**Fix Verified** - Only verified owners, assigned active staff, or SuperAdmins for the target venue can mutate live relay state, upload local audio, or pair a TV.

---

### Forged Voter Identity on Live Quiz
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Trusted Identity Bypass |
| Impact | Medium |
| Affected File | `server.ts:762-815` |
| Test Scenario | Multiple `POST /api/venue-live/le-mbolo-lounge/quiz-vote` calls rotating `{"uid":"fake-1"}`, `{"uid":"fake-2"}` |

#### How It Was Fixed
Removed reliance on `body.uid` and required a verified Firebase ID token, binding each vote key to `${roundId}:${user.uid}`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Vote request hits `POST /api/venue-live/:barId/quiz-vote` (`server.ts:762`) | Handler calls `verifyFirebaseIdToken(req)` |
| 2 | Valid session yields `user.uid` (`server.ts:779`), ignoring any `uid` in request body | Duplicate vote key `${roundId}:${user.uid}` is detected (`server.ts:797`) |
| 3 | Final result | Returns `alreadyVoted: true` without incrementing `votes` |

#### Conclusion
**Fix Verified** - Attackers cannot stuff votes by spoofing arbitrary `uid` strings in JSON payloads.

---

### Unvalidated Relay Payloads & SVG Logo Data URI
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Input Sanitization / Unsafe SVG Data URI |
| Impact | Medium |
| Affected File | `server.ts:375-560`, `src/services/venueExtensionsService.ts:630-660`, `firestore.rules:109` |
| Test Scenario | `PUT /api/venue-live/le-mbolo-lounge` with `barLogoUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+"` or `social.googleReviewUrl: "javascript:alert(1)"` |

#### How It Was Fixed
Removed `svg+xml` from logo allowlists across Express, browser sanitizers, and Firestore rules, rasterized uploaded SVG files on `<canvas>`, and added strict `http:`/`https:` URL and schema sanitizers for `menu`, `quiz`, `social`, and `tvBackup`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `data:image/svg+xml;base64,...` reaches `sanitizeServerBarLogoUrl` (`server.ts:390`) or `isValidBrandingLogoUrl` (`firestore.rules:109`) | Does not match raster `png|jpeg|jpg|webp|gif` regex -> rejected (`null` / rule denied) |
| 2 | `javascript:alert(1)` reaches `sanitizeServerSocialPayload` -> `sanitizeServerHttpUrl` (`server.ts:375`) | Protocol check (`http:`/`https:`) drops the invalid URL to `''` |
| 3 | Final result | Only safe raster images and `http(s)` links are persisted or broadcast |

#### Conclusion
**Fix Verified** - Neither executable SVG data URIs nor `javascript:` URLs can pass server, client, or Firestore validation.

---

### DOM `innerHTML` Decoding & Dynamic Thumbnail URLs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe DOM Sink & Unvalidated Media URLs |
| Impact | Medium |
| Affected File | `src/services/youtubeSearch.ts:31-62`, `src/components/YouTubePlayer.tsx:133`, `src/components/TrackArtwork.tsx:100`, `firestore.rules:156` |
| Test Scenario | Malicious string `&lt;img src=x onerror=alert(1)&gt;` passed to `decodeEntities`, or `thumbnailUrl: "javascript:alert(1)"` written to a request document |

#### How It Was Fixed
Replaced `textarea.innerHTML` with pure regex entity replacement, switched `YouTubePlayer` container cleanup to `replaceChildren()`, and enforced `http:`/`https:` URL validation on thumbnails across client services, components, and Firestore rules.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Encoded string enters `decodeEntities` (`src/services/youtubeSearch.ts:31`) | Decoded purely as a JS string without touching any DOM `innerHTML` sink |
| 2 | `thumbnailUrl: "javascript:alert(1)"` enters `sanitizeThumbnailUrl` (`src/services/mizikiEngine.ts:62`) and `isValidOptionalHttpUrl` (`firestore.rules:105`) | Fails `http:`/`https:` check -> stripped on client and rejected in Firestore |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Zero `innerHTML` assignments remain in `src/` and non-HTTP(S) media URLs are blocked at every layer.

---

### Tampering with Quiz Options During Client Vote
#### Summary
| Field | Value |
|---|---|
| Issue Type | Insufficient Database Field Integrity Check |
| Impact | Medium |
| Affected File | `firestore.rules:450, 1029` |
| Test Scenario | Authenticated guest submits a `quizVotes` batch updating `extensions/quiz` to set `options[0].votes = 999` or alter `options[1].label` |

#### How It Was Fixed
Validated all quiz options with `isValidQuizOption` and added `isQuizOptionVoteStepValid` in `firestore.rules` so each option's `id` and `label` must remain identical and `votes` may increment by exactly `+1` only on the matching `optionIndex`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged `quiz` update arrives in Firestore `match /extensions/{extId}` (`firestore.rules:1025`) | Reaches `isQuizOptionVoteStepValid` (`firestore.rules:126`) |
| 2 | `newOpt.votes == (isTarget ? oldOpt.votes + 1 : oldOpt.votes)` evaluates `999 == oldOpt.votes + 1` and `newOpt.label == oldOpt.label` | Evaluates to `false` -> Firestore denies the batch |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Clients can only cast a single `+1` vote on their chosen quiz option without altering other options or scores.

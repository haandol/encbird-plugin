# Expression and scenario recommendations

Read this reference when retrieving EncBird-generated learning materials or marking a suggested expression as registered. For expression registration, also read [Expressions and review](expressions-and-review.md).

`encbird_list_suggested_expressions` and `encbird_list_freechat_scenarios` return arrays directly under `data`. Use the materials EncBird returns; the plugin cannot save host-generated suggestions or scenarios, inspect the memory behind recommendations, or accept `factRefs`. Explanations and practice in the conversation can adapt to the learner without claiming they were saved as EncBird materials.

After the learner chooses a suggested expression, keep its original `phraseHash` and `version`. Complete the separate `add_expression` registration flow with its existing approval requirement. Only after it confirms registered NORMAL vocabulary, call `accept_suggested_expression` with that original hash/version and `registrationKey` from the successful registration attempt: preserve its original `idempotencyKey`, since the current response does not echo the key. The key must be 1–128 printable ASCII characters without spaces or controls; never invent a replacement after registration. Explicit version 0 is allowed for a legacy candidate. This is a zero-charge acknowledgement, not registration or a substitute for paid approval; it does not generate vocabulary, charge credits, or create a registration receipt.

EncBird decides ownership from its own registration records: a registration receipt binds a corrected spelling to the original choice, and an expression the learner already owned without a receipt can still be accepted. Always send the original hash/version/key. Do not infer an alias from spelling or learning history, and do not try a different key or ownership path when a receipt is rejected.

On acknowledgement failure, tell the learner that the expression is already registered in the dictionary and only marking the recommendation saved remains; retry acceptance with the exact same payload. Do not register or charge again, and do not silently accept a changed candidate version.

Acceptance returns `{phraseHash,version,status:"saved"}`. Expression recommendations do not register vocabulary or authorize credits. Scenario recommendations do not start a chat.

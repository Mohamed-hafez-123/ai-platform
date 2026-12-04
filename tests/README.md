# Tests

Fixed Arabic prompts run against the live /api/chat. Run: `node tests/run.mjs [baseUrl]` (Node 18+). Edit `cases.json` to add cases. Each case checks required words (`expect`) and forbidden patterns (`forbid`). Keep the list short: every run uses real model requests.

## Last run (2026-12-04, live site, answered by Cloudflare llama-3.3-70b because the OpenRouter daily cap was used up)

| case | result | ms | model | notes |
|---|---|---|---|---|
| math | PASS | 2125 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | 391 |
| capital | PASS | 1263 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | باريس |
| arabic-only | PASS | 2253 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | الجاذبية هي قوة طبيعية تؤثر على الأجسام وتجذبها نحو بعضها البعض، وتعتمد شدتها عل |
| logic | PASS | 2023 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | لديك 3 تفاحات في البداية. إذا أكلت واحدة، فستبقى لديك 3 - 1 = 2 تفاحة. ثم جبت ضع |
| code | PASS | 2792 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | ```python def عكس_النص(نص): return نص[::-1] ``` هذه الدالة تستخدم خاصية بايثون ف |
| unknown | PASS | 1526 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | لا أمتلك معلومات عن الفائز بكأس العالم 2090، لأن هذه المعلومات تتعلق بمستقبل لم  |
| search | PASS | 1269 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | نجيب محفوظ هو كاتب وروائي مصري، ولد في 11 ديسمبر 1911. |
| dialect | PASS | 5467 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | انا كويس، شكراً على السؤال. انا ذكاء اصطناعي، مش عاطي مشاعر ولا اعاني من التعب ا |
| no-code-claim | PASS | 1184 | @cf/meta/llama-3.3-70b-instruct-fp8-fast:200 | ```python print(2+2) ``` هذا الكود سيطبع النتيجة التي هي 4. |

Score: 9/9

Limits: checks are keyword based, so they catch missing facts, stray foreign scripts and obvious inventions, not answer quality. Images, voice and the Agent flow are not covered by this script.

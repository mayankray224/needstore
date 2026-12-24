# Needstore

Know what each app will ask for, before you promise a launch date.

Needstore helps a product manager plan an OAuth app launch. For each provider it shows what to keep ready, how long approval takes, what an AI agent can do, where a person must take over, and what can block you. Type an app outside the library and an agent researches it and writes a guide.

## Try it

Live site: https://needstore.vercel.app

## Run it

Needs Node 20 or later. There are no packages to install.

    GEMINI_API_KEY=your-key npm start    # http://localhost:3000
    npm test

The four ready guides work without a key. Live research needs one of these:

- `GEMINI_API_KEY`: works on Google's free tier. Only the app name a visitor types and the text of public documentation pages are sent. Google may use free-tier content to improve its products.
- `ANTHROPIC_API_KEY`: paid. Set a spending limit. `MODEL` is optional.

To deploy on Vercel, import the repository, choose the preset "Other", add the key as an environment variable and deploy.

## Key decisions

1. **The user is a PM planning a launch.** Developers can find setup steps. The PM is the one who promises a date without knowing the wait.
2. **"What to keep ready" and "time to launch" come first.** They are the two things a PM can act on today.
3. **Every guide starts with "what access do you need?"** The wait depends on access, not only on the app. Sending through Gmail is estimated at about 10 to 13 business days. Reading Gmail is 6 weeks, plus a security assessment. A smaller first release can save a launch.
4. **Fill it once.** This comes from my work with e-way bills, where the same details are typed again and again. Details entered once fill the answers and tick the checklist in every guide.
5. **Track the wait.** This comes from chasing pending approvals on GeM bids and tickets. The tracker shows days waited, a follow-up date and a ready message.
6. **An unknown stays unknown.** If a provider publishes no review time, Needstore refuses to calculate an apply-by date.

## How the agent works

1. The model names the provider's likely documentation pages.
2. Code opens those pages and the documentation site's own index (`llms.txt` or `sitemap.xml`). It reads the most useful pages on both subjects: creating the app and getting it approved. The model gets up to 12 of them. Pages that do not exist are dropped.
3. Code copies out the sentences with times, install limits and review rules, and puts them in front of the model. The model writes a structured guide using only the text that was read. It cites pages by number and code fills in the links. If no page can be read, no guide is written.
4. At least one path must cover outside customers. An early test described Zoom's internal app type, which needs no review, and would have misled a PM. If customer approval is missing, the guide now says so at the top.
5. A wait time, or "no review", must come with the provider's exact sentence. Code checks that the sentence is on the page and shows it in the guide. Without it, the wait becomes "No published time". This rule came from a Calendly test, where the page was silent about reviews and the agent wrote that there was none.
6. Code checks every claim (`GP_CHECK` in `prompt.js`). If a cited page was not read, the claim becomes "Not confirmed". If an "official" link is not on the provider's domain, it becomes "Third-party source". The guide shows how many labels were lowered.

With an Anthropic key, steps 1 and 2 use web search instead, which also finds third-party reports.

The first free version used Gemini's Google Search tool. Google had closed that model to new accounts, so the app now reads the documentation itself.

The agent does not log in, submit forms or handle secrets. Those steps are marked "You do this".

## What was checked

The four guides were researched on 22 December 2026.

| Finding | What we did |
|---|---|
| Meta's walkthrough says a decision comes within a week. A December 2026 third-party guide reports up to 20 business days, plus up to 14 for business verification. | Show both and plan for the longer one |
| LinkedIn's review page gives no time for either tier | Show "No published time" and give no apply-by date |
| Notion only reviews Marketplace listings | Split Notion into two paths. A direct connection has no review. |
| The LinkedIn Help page could not be opened by our tools, only read as a search excerpt | Listed under "What we could not confirm" |

Live test on 23 December 2026, using Claude with web search: an app outside the library, Zoom, took about a minute. The guide split private apps from apps for outside customers. It said that Zoom publishes no review time and marked one team's 20-day report as third party. The label check lowered one claim.

Live tests on this site on 24 December 2026, using the free Gemini key. I compared the main claims with the provider's own pages:

| App | What went wrong at first | What changed | Result after the change |
|---|---|---|---|
| Zoom | Described only the internal app type, "no review wait" | At least one path must cover outside customers. The agent finds pages through the site's own index. | 30 seconds. Review is mandatory for public and unlisted apps, and no time is published. |
| HubSpot | Said customers need Marketplace approval | Code copies out limits and times first. Links are filled in by code. | 52 seconds. Up to 25 installs before listing, three active installs needed to list, 10 to 60 days. |
| Slack | Missed the Marketplace option because the agent opened the wrong pages | Better page choice from the index descriptions | Both options shown. It still called the security review "mandatory", while Slack only reserves the right to run one. The prompt now asks for the page's own strength of wording. |

## Limitations

- No setup has been completed end to end. The guides come from documents, not from finished approvals.
- Work hours are estimates. Apply-by dates assume 6 focused hours a day.
- Business days are Monday to Friday. Public holidays are not removed.
- The label check proves that a source exists and where it is hosted. It does not prove that the source says exactly what the claim says. The Slack test above shows this. Only the approval wait has its exact sentence checked and shown. Next step: do the same for every claim.
- Two runs for the same app can differ, because the free models differ in quality and any of the four may answer.
- Google's free models are often busy. Needstore tries four models up to three times, then asks the visitor to try again. The ready guides always work.
- The free route reads only the provider's own pages, so it misses waits reported by other developers. It cannot read pages that need JavaScript or a login.
- `officialDomains` is named by the model, so a wrong domain could pass as official.
- A shared link carries the whole guide inside it. Someone could edit one, so generated guides always say that nobody has reviewed them.
- Rate limiting is basic and kept in memory. It is for a demo, not production.
- Details and tracker entries stay in one browser and do not sync.

## Next

Complete one real setup and mark those steps "Tested", re-check guides on a schedule, and grow the library to 100 apps using the same generator with human review.

Built with AI coding tools. The product decisions above are mine.

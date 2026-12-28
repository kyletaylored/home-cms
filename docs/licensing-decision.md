# Licence and ways to earn: decision note

For Kyle to decide before `v1.0.0` ([#58](https://github.com/kyletaylored/home-cms/issues/58)). Researched on
27 December 2026. This is not legal advice: have a lawyer check the final choice.

## Recommendation

1. **Licence:** move the whole repository from MIT to **AGPL-3.0**, with a written permission for app stores.
2. **Contributions:** ask for a contributor agreement (CLA) from the first outside pull request.
3. **Name and logo:** add a short trademark policy.
4. **Money:** start with GitHub Sponsors. Then build one paid service: reaching home from outside, with push
   notifications.

The app stays free and complete for anyone who hosts it.

**Do it before 1.0.** Kyle wrote every commit apart from dependency updates, and there are no forks. Once others
contribute, a change needs their agreement. Versions already released stay MIT for good.

## Which licence

| | MIT (today) | AGPL-3.0 | FSL |
| --- | --- | --- | --- |
| Families can use and change it for free | Yes | Yes | Yes |
| Someone can sell a hosted copy | Yes, and keep their changes private | Yes, but must offer users their source | No, not as a competing product |
| Someone can publish the app under their own name | Yes | Yes, with source | No, if it competes |
| Counts as open source | Yes | Yes | No. Each release becomes MIT or Apache 2.0 after two years |
| Fits the "open-source alternative" message | Yes | Yes | Weakly |

- **Stay on MIT** if the most people using it matters more than anything else.
- **AGPL** keeps the open-source promise and removes the main reason to resell it quietly. Immich, a self-hosted photo
  app for the same audience, uses it and sells an optional supporter key.
- **FSL** protects a business best, but many self-hosters avoid licences that aren't open source.

Most dependencies are MIT, ISC, BSD or Apache 2.0, which can be used in an AGPL project. A full check is part of the
work below.

### The app stores

Store terms add limits that the GPL family doesn't allow, and GPL apps have been removed for it. That affects people who
publish *someone else's* code: Kyle can publish his own under any terms. Two things keep that true:

- a CLA, so contributions can be published too
- a written extra permission for app stores, as other projects have done

### CLA or DCO

A DCO sign-off only says "I may contribute this". A CLA also lets the project offer the code under other terms, which
the stores and any later paid licence need. It puts some contributors off, so keep it to one page.

### ShadCN Studio components

Its [licence](https://shadcnstudio.com/license), read on 27 December 2026, allows its paid components in a finished app
that is open source, as long as the app's main purpose isn't to share them. It doesn't allow:

- sharing the components or anything made from them separately from the app, or in a repository of their own
- distributing a theme or template made with them, even for free
- building a competing component library

MIT and AGPL both let anyone take any file and share it again, which paid components don't allow. So **keep paid
components out of the repository**, or mark their files as not covered by our licence. A search found no trace of any in
the code today, only the setup for installing them. Free components carry their own limit: they can't be resold or
shared unchanged.

## Ways to earn, in order

| | What it needs in the code | Verdict |
| --- | --- | --- |
| **GitHub Sponsors** | A link | Now. Little work, little income |
| **Remote access and push** | A relay run by Kyle, accounts and billing | First paid product. A store app needs a push relay anyway. Home Assistant's version costs $6.50 a month |
| **Supporter key** | A key check that unlocks only a thank-you | Good second step |
| **Managed AI** | Usage limits and billing | Later. People can already bring their own key |
| **Paid features in the app** | Store purchases | Later. The app has fewer features than the free website today |
| **Hosted plan** | Many households on one system | Not now. The most support work, and it weakens "your data stays home" |
| **Hardware** | Stock and shipping | No |

Both stores take 15% from small developers (up to $1 million a year), so a subscription sold on the web earns more.

## If Kyle says yes

- [ ] Replace `LICENSE`, add the app store permission, and update `README.md`, the site's footer and `llms.txt`
- [ ] Add `CONTRIBUTING.md` with the CLA, and a trademark policy
- [ ] Check every dependency's licence, and the bundled fonts and icons
- [ ] Ask ShadCN Studio in writing about the two open points below, before adding any of its paid components
- [ ] Turn on GitHub Sponsors (Kyle)

## Not confirmed

- Whether an app store permission holds up legally. Projects rely on it; no court ruling was found.
- Whether ShadCN Studio accepts its paid components in a repository whose own licence lets anyone reuse the code.
- Whether themes made with its generator may ship as presets inside an app.
- What remote access would cost to run.

## Sources

- [FSL, by its authors](https://fsl.software/)
- [Immich's licence and product keys](https://immich.app/blog/immich-product-keys)
- [Home Assistant's subscription price](https://www.nabucasa.com/pricing/)
- [Mosh's app store permission](https://sources.debian.org/src/mosh/1.2.4a-1/COPYING.iOS)
- [VLC's removal from the App Store](https://www.computerworld.com/article/1347653/gplv2-blocks-vlc-from-apple-s-app-store.html)
- [ShadCN Studio's licence](https://shadcnstudio.com/license)
- [Apple's 15% programme](https://developer.apple.com/app-store/small-business-program/)

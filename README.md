# Spoof Check

**Can a stranger send email as your company?**

[Open the live page](https://rbbtz.github.io/spoof-check/)

![Twelve envelopes waiting beside three trays marked turned away, spam and inbox](docs/screenshot.png)

## The problem

Anyone can type any address into the From line of an email. A public rule called DMARC tells inboxes what to do with fakes. Many companies publish the rule in its watching mode and never finish.

On December 24, 2026 I checked the 1,000 most visited domains. 946 answered and 647 of those take email. Of the 647, 74 had no rule, 86 only watched and 8 stopped some. That is 168 popular domains that let fakes through.

## Who it is for

**Primary user:** the person at a small company who looks after the domain, often without meaning to.

**Job to be done:** tell me if fakes of us get through, and give me the exact line to paste next.

## What it does

| Feature | Why it is there |
|---|---|
| Send a pretend fake | Twelve envelopes land where the rule would put them |
| The next step, one notch at a time | Jumping to the strictest rule can block your own invoices |
| A record to copy | Ends in an action |
| The survey | Shows that this is common, and fixable |
| A link for each domain | Send it to whoever runs the DNS |

## How it works

The page asks Cloudflare for three public records: where mail arrives (MX), who may send (SPF) and what to do with fakes (DMARC). Google is the spare. No email is sent. If a subdomain has no rule of its own, it uses the rule of its parent, as the standard says.

## Design

The verdict is a place. Envelopes slide into the inbox, the spam folder or the turned away pile, so nobody has to know what p=quarantine means.

The colors come from one set in _A Dictionary of Color Combinations_, which Sanzo Wada began in the 1930s. Every project of mine uses the same set. The typeface is Google Sans Flex, under the SIL Open Font License.

## What it cannot tell you

- Whether one inbox follows the rule. Large ones do and some small ones do not.
- Whether your own senders all pass. Read the reports before turning on blocking.
- Lookalike names, such as a zero in place of an O.
- The 54 surveyed domains that did not answer.

## Run it

Plain JavaScript with nothing to install. Serve the folder and open it.

```
python3 -m http.server
npm test
node scripts/survey.mjs     # run the survey again
```

## Sources

Cloudflare and Google DNS over HTTPS. Popular domains from the [Tranco](https://tranco-list.eu) list.

MIT license. Data belongs to its publishers.

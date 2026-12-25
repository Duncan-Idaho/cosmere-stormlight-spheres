# Cosmere Stormlight Spheres

A Foundry VTT module for the [Cosmere RPG](https://github.com/the-metalworks/cosmere-rpg) system: it tracks which
spheres are lit and which are dun, so that the table does not have to.

> [!WARNING]
> **AI notice:** this module is written by an AI (Claude), under human direction.

## Installation

In Foundry's setup screen, open **Add-on Modules → Install Module** and paste this manifest URL:

```
https://github.com/Duncan-Idaho/cosmere-stormlight-spheres/releases/latest/download/module.json
```

Then enable the module in your world, along with the Stormlight Handbook and
[Cosmere Enhanced System](https://github.com/Duncan-Idaho/cosmere-enhanced-system) 1.1.0 or later.

## What it does

- **Breathe Stormlight** drains the character's lit spheres and restores Investiture. If there are not enough
  spheres, the refill is partial. The result is announced in the chat, with any Stormlight lost.
- **Starting an encounter** does the same for every player character in it, at no action cost. A surprised character
  starts with 1 Investiture, as the rules say: raised to 1 by draining if lower, never lowered. The chat message names
  who was refilled with the spheres drained, who was already full, and surprised characters with their starting value.
  An Empowered character is not drained either: their Investiture is refilled without spending spheres, by
  [Cosmere Enhanced System](https://github.com/Duncan-Idaho/cosmere-enhanced-system) when its rule is automatic. The chat message names them too.
- **Highstorm:** a GM button (cloud icon, in the token controls) lights the spheres of the party, or of the selected
  tokens.
- **Make spheres dun:** its mirror (moon icon, in the token controls) makes the lit spheres of the same characters dun,
  after a confirmation: for the Weeping, a long stay in Shadesmar or any long time without a highstorm. Nothing runs
  out on its own.
- **Equipment:** the state of each pile is visible; all or part of a pile can be switched, and identical piles merge.

Only player characters are tracked: adversaries keep their free refill. There is no setting to loosen the tracking: if
you do not want it, do not enable the module.

## Hiding sphere draining (world setting)

At the start of an encounter and with Breathe Stormlight, the chat message says how much Investiture was restored and
which spheres were drained. **Hide sphere draining from players** chooses who reads the second part:

| Choice | Who reads only the Investiture |
| --- | --- |
| **Never** (default) | players with a veiled character (see below); nobody without Veiled Paths |
| **From players with a veiled character** | the same |
| **From every player** | every player |

That shorter text names neither spheres nor Stormlight, for instance "X recharges investiture: +4 (5/5).". The GM always
reads everything. The system's own action card and the state of the spheres on the sheet do not change.

### With Veiled Paths

With [Cosmere Veiled Paths](https://github.com/Duncan-Idaho/cosmere-veiled-paths), a player with a veiled character is one
who owns at least one character whose Stormlight veil is lowered. That player reads only the Investiture whichever
character the message is about, even a neighbour whose veil is raised, and whatever the setting: this is why "Never" and
the second choice have the same effect. The warning shown when Breathe Stormlight is refused is neutral for them too.

This hides text on screen, it is not a lock: the full text is stored with the message, so a player who digs into the
browser console can read it. Who may read a message is decided when it is posted: changing the setting or raising a veil
later does not reveal older messages.

## Stormlight loss (world settings, both optional)

- **Start of combat: Stormlight is lost, then refilled** (off by default). On: at the start of an encounter every
  player character's Investiture first drops to 0, then is refilled by draining spheres: to the maximum, or to 1 if
  surprised. Off: the rule above. An Empowered character is never reset nor drained.
- **Investiture lost outside combat** (every rest by default; or never, or on a long rest only). At the chosen rest,
  player characters' Investiture drops to 0; spheres do not change.

## Cosmere Enhanced System (required)

Since version 0.5.0, this module requires
[Cosmere Enhanced System](https://github.com/Duncan-Idaho/cosmere-enhanced-system) 1.1.0 or later, and it no longer ends
the Empowered state at rest: that is now a rule of Cosmere Enhanced System.
**Without it, Empowered no longer ends at rest.**

- Its "Empowered ends at rest" rule, in automatic, removes the state (every rest, or a long rest only, as set there).
  The client of whoever makes the rest applies it, with or without a GM connected.
- It takes over the value you had chosen for this module's former "Empowered state lost at rest" setting, the first time
  it is launched with this module active: "never" leaves its rule manual, "long rest" and "every rest" make it
  automatic, with that choice.
- The start of an encounter is handled after its own rules, so a character surprised by an injury starts with 1
  Investiture.

The Investiture lost outside combat stays here, unchanged.

## Stormlight rate

A world setting, chosen by the GM and applied from the next drain:

| Choice                      | 5 chips | Mark    | Broam    |
| --------------------------- | ------- | ------- | -------- |
| **Proportional** (default)  | 1 point | 1 point | 4 points |
| One point per mark or broam | 1 point | 1 point | 1 point  |

The proportional rate and the chip rate are house rules: the Handbook gives 1 point per drained mark or broam and does
not mention chips. The colour of the gem changes nothing.

A sphere is drained whole. At the proportional rate, the module restores as many points as possible, then wastes as
little Stormlight as possible, then spends broams before marks and marks before chips. At the other rate, it drains
marks, then broams, then chips.

## About this module

A personal module, shared publicly in case it helps someone else. It is written with AI assistance and developed
separately: it is not affiliated with The Metalworks or with any community module, and it does not aim to replace any of
them. No contributions or requests are sent to those projects.

## Requirements

Foundry VTT 13 or 14, the `cosmere-rpg` system 3.0.0 or later, and the Stormlight Handbook module
(`cosmere-rpg-stormlight-handbook`) 3.0.0 or later, which provides dun spheres and the Breathe Stormlight action, and
[Cosmere Enhanced System](https://github.com/Duncan-Idaho/cosmere-enhanced-system) 1.1.0 or later.

## Development

```
npm ci
npm run build      # the module, in dist/
npm run typecheck
npm run lint
npm test
```

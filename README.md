# Cosmere Stormlight Spheres

A Foundry VTT module for the [Cosmere RPG](https://github.com/the-metalworks/cosmere-rpg) system: it tracks which
spheres are infused and which are dun, so that the table does not have to.

> [!WARNING]
> **AI notice:** this module is written by an AI (Claude), under human direction.

## Installation

In Foundry's setup screen, open **Add-on Modules → Install Module** and paste this manifest URL:

```
https://github.com/Duncan-Idaho/cosmere-stormlight-spheres/releases/latest/download/module.json
```

Then enable the module in your world, along with the Stormlight Handbook module.

## What it does

- **Breathe Stormlight** drains the character's infused spheres and restores as much Investiture. If there are not
  enough spheres, the refill is partial. The result is announced in the chat.
- **Starting an encounter** does the same for every player character in it, except surprised ones, at no action cost.
- **Highstorm:** a GM button (cloud icon, in the token controls) infuses the spheres of the party, or of the selected
  tokens.
- **Equipment:** the state of each pile is visible; all or part of a pile can be switched, and identical piles merge.

Only player characters are tracked: adversaries keep their free refill. There is no setting to loosen the tracking: if
you do not want it, do not enable the module.

House rule: five chips give one point of Investiture, like one mark or one broam.

## About this module

A personal module, shared publicly in case it helps someone else. It is written with AI assistance and developed
separately: it is not affiliated with The Metalworks or with any community module, and it does not aim to replace any of
them. No contributions or requests are sent to those projects.

## Requirements

Foundry VTT 13, the `cosmere-rpg` system 3.0.0 or later, and the Stormlight Handbook module
(`cosmere-rpg-stormlight-handbook`) 3.0.0 or later, which provides dun spheres and the Breathe Stormlight action.

## Development

```
npm ci
npm run build      # the module, in dist/
npm run typecheck
npm run lint
npm test
```

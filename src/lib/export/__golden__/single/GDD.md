# Space Courier — Game Design Document

_Last updated: 2026-12-18_

## Table of Contents

1. [Overview](#1-overview)
2. [Core loop](#2-core-loop)
3. [Mechanics](#3-mechanics)
4. [Controls](#4-controls)
5. [World & levels](#5-world--levels)
6. [Characters](#6-characters)
7. [Art & audio](#7-art--audio)
8. [Scope & plan](#8-scope--plan)
9. [Narrative](#9-narrative)

## 1. Overview

- **Working title:** Space Courier
- **Genre:** Roguelite, Action
- **Platforms:** PC, Steam Deck

### Elevator pitch

Deliver packages across a **collapsing** galaxy before the _void_ catches up.

### Unique selling points

- Procedural routes
- Ship upgrades

### Pillars

- Speed over safety
- Every run tells a story
  - Emergent events

See [the art bible](https://example.com/art) and use `snake_case` names. 5 \* 3 = 15.

- [x] Prototype
- [ ] Playtest

## 2. Core loop

### Loop steps

1. Explore
2. Fight
3. Loot

```mermaid
flowchart LR
    n1["Explore"]
    n2["Fight #quot;boss#quot;"]
    n3["Loot"]
    n1 -->|"finds enemy"| n2
    n2 --> n3
    n3 --> n1
```

- Explore → Fight "boss" (finds enemy)
- Fight "boss" → Loot
- Loot → Explore

### The loop

Explore

Fight "boss"

Loot

## 3. Mechanics

_Not written yet._

## 4. Controls

### Control map

| Action | Keyboard / Mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Jump | Space | A | Tap |
| Boost \| Dash | Shift | RB |  |

## 5. World & levels

_Not written yet._

## 6. Characters

### Crew

Pilot — reckless but kind

##### Robot

### Hero

Main character

#### Gear

**Loadout**

- [x] Blaster
- [ ] Jetpack

## 7. Art & audio

- **Mood keywords:** Neon, Lonely

### Palette

- `#3b2a7a` — Void
- `#f07a3b`

![Ship over a planet](assets/0123456789abcdef.png)

_Key art_

🔊 [Engine hum](assets/fedcba9876543210.ogg)

- [Refs](<https://example.com/refs (old)>) — Mood board

**UI**

- `#ffffff` — Text

**Tracks**

| Track | Mood |
| --- | --- |
| Title | Calm |

## 8. Scope & plan

### Must-haves

- [x] Core loop
- [ ] Three sectors

## 9. Narrative

_Not written yet._

# Core loop

## Loop steps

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

## The loop

Explore

Fight "boss"

Loot

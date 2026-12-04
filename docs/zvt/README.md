# ZVT Protocol Reference (Card Terminal Integration)

Official ECR-Interface specification for ZVT (manufacturer-independent protocol
between payment terminals and cash register systems), used in the DE/AT market
(Fiserv/First Data, HND, PAX, Ingenico, Nexi/CCV terminals).

## Source documents

| File | Content | Pages |
|---|---|---|
| `PA00P015_13.13_final.pdf` | Application layer: Commands (0x0600 Authorization, 0x0440 Reversal, 0x0500 End-of-Day, Registration, Status), Bitmaps, Error messages | 219 |
| `PA00P016_04_en.pdf` | Transport layer: TCP connection, framing, Ack/Nak, block size | 17 |

Downloaded from the terminal vendor's open documentation portal:
- http://www.terminalhersteller.de/downloads/PA00P015_13.13_final.pdf (2025-06-24 build)
- http://terminalhersteller.de/downloads/PA00P016_04_en.pdf

## Implementation plan (planned module: `payments-terminal`)

- Own ZVT client on Node `net.Socket` (port 2001), implemented against these
  PDFs — not against a third-party npm package. Open-source cross-references
  for validation only:
  - Portalum.Zvt (C#, MIT, active) — https://github.com/Portalum/Portalum.Zvt
  - EVerest/zvt (Rust, Apache-2.0, active) — https://github.com/EVerest/zvt
  - `zvt` on npm (2020, unmaintained) — read-only protocol reference
  - `@accurateitsolutionorg/nexi-zvt-client` (2026, MIT, includes TCP mock terminal)
- Scope: only universally supported commands — Authorization, Reversal,
  End-of-Day, Status. Keep response parsing bitmap-driven and tolerant of
  unknown fields for firmware/version differences.
- Config per branch/deployment: `terminalHost`, `terminalPort` (default 2001),
  `terminalPassword` (acquirer-specific config byte; standard byte works for
  Auth/Reversal/EoD).
- Data model: `TerminalPayment` (orderId, terminalId, trace, RRN, amount,
  status PENDING/AUTHORIZED/DECLINED/REVERSED/ERROR, rawResponse); idempotent
  via trace number.
- Fiscal coupling: card payment completion writes the payment and runs the
  existing fiscal receipt flow (fiskaltrust `recordPaidOrder` / `recordRefund`)
  in the same transaction, as with all other payment methods.
- Hardware prerequisite: a ZVT-enabled terminal with TCP/IP and ZVT activated
  by the acquirer. Final acceptance testing must happen with real hardware;
  unit tests use documented byte streams plus a TCP mock terminal.

## Status

- [x] Specification PDFs downloaded into this directory
- [ ] Cross-check command codes in PDFs vs. Portalum/EVerest implementations
- [ ] Backend module (blocked on target terminal choice, but implementation
      against the standard is possible without it)

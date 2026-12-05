---
title: "Ticket Fares Tapper: a UK rail fare comparison desk"
attribution: "Led"
role_line: "A personal project turning a multi-tab commuter fare spreadsheet into a test-verified web tool"
category: "Operational improvement"
lenses: [hands-on]
capabilities: [automation, engineering]
sector: "Personal project"
status: "Live"
lesson: "Turning messy pricing rules into pure, tested functions makes complex trade-offs easy to inspect."
weight: 18
highlight: false
publish: true
---

Ticket Fares Tapper is a UK rail fare calculator and commuter comparison desk, live at [fares.apswood.uk](https://fares.apswood.uk/). It grew out of a personal spreadsheet built to untangle when a direct rail ticket beats a split journey, a day travelcard, or contactless pay-as-you-go daily and weekly capping across the West Coast Main Line, the East Coast Main Line, and London zones 1 to 3.

Underneath, the application is a zero-dependency static site served via Cloudflare Workers. All fare logic, railcard clamping, and weekly cap curves live in pure ES modules, separated from the interface and verified by an offline unit test suite against the original spreadsheet calculations.

The interface follows a British railway information-desk theme with both light and dark modes, a linear route corridor diagram, and shareable URLs that preserve a journey's stations, railcard, and travel window without cookies or server-side state.

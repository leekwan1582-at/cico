
# Voya

## Wireframe
```
┌────────────────────────────────────────────────────────────────────────────────────┐
│  ✈  Voya                     [Trip: SG–Yunnan 2026/27 ▾]  👤 admin  │  navbar (bg-dark text-white)
├────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                    │
│  ┌─ Trip Header ────────────────────────────────────────────────────────────────┐ │
│  │  SG–Yunnan 2026/27                                                           │ │
│  │  28 Dec 2026 → 06 Jan 2027   •   10 days   •   2 travellers                  │ │  card, p-3
│  │  [ + Add Transport ]  [ + Add Stay ]  [ + Add Activity ]                     │ │  btn btn-primary / btn-outline-secondary
│  └──────────────────────────────────────────────────────────────────────────────┘ │
│                                                                                    │
│  ┌─ KPI Strip (row g-3) ────────────────────────────────────────────────────────┐ │
│  │ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐                          │ │
│  │ │ Days     │ │ Transport│ │ Stays    │ │ Activities│                         │ │  col-md-3, card text-center
│  │ │   10     │ │    6     │ │   5      │ │   17     │                          │ │
│  │ └──────────┘ └──────────┘ └──────────┘ └──────────┘                          │ │
│  └──────────────────────────────────────────────────────────────────────────────┘ │
│                                                                                    │
│  ┌─ Two-column body (row g-3) ──────────────────────────────────────────────────┐ │
│  │ ┌── Left col (col-lg-8): Day Timeline ─────────────────────────────────────┐ │ │
│  │ │                                                                          │ │ │
│  │ │  ┌─ Day card — 28 Dec 2026 (Dali) ─────────────────────────────────┐    │ │ │
│  │ │  │ ● Mon 28 Dec   ▸ base: Dali                          [edit] [⋯] │    │ │ │  card, card-header d-flex
│  │ │  │ ┌─ Transport ────────────────────────────────────────────────┐   │    │ │ │
│  │ │  │ │ ✈ 02:45 SIN T3 → 06:45 KMG          booked  [SIN T3→KMG]  │   │    │ │ │  list-group-item
│  │ │  │ │ 🚕 07:30 KMG Airport → KMG Rail Stn  planned [Didi ~1.5h]  │   │    │ │ │
│  │ │  │ │ 🚆 11:00 KMG Rail Stn → Dali 13:30   planned [Kunming→Dali]│   │    │ │ │
│  │ │  │ └────────────────────────────────────────────────────────────┘   │    │ │ │
│  │ │  │ ┌─ Stay ────────────────────────────────────────────────────┐   │    │ │ │
│  │ │  │ │ 🏨 Yuanlu · Shanqin   check-in 28 → out 29  candidate     │   │    │ │ │
│  │ │  │ └────────────────────────────────────────────────────────────┘   │    │ │ │
│  │ │  │ ┌─ Activities ──────────────────────────────────────────────┐   │    │ │ │
│  │ │  │ │ 15:00–18:00  Dali Ancient City walk     sightseeing       │   │    │ │ │
│  │ │  │ │ 19:00–20:30  Dinner at Yumi Duoduo      food              │   │    │ │ │
│  │ │  │ └────────────────────────────────────────────────────────────┘   │    │ │ │
│  │ │  └──────────────────────────────────────────────────────────────┘    │ │ │
│  │ │                                                                          │ │ │
│  │ │  ┌─ Day card — 29 Dec 2026 (Dali) ─────────────────────────────────┐    │ │ │
│  │ │  │ ● Tue 29 Dec   ▸ base: Dali                          [edit] [⋯] │    │ │ │
│  │ │  │ ... (same sub-blocks: Transport / Stay / Activities)            │    │ │ │
│  │ │  └──────────────────────────────────────────────────────────────┘    │ │ │
│  │ │                                                                          │ │ │
│  │ │  [ load more / virtualized list ]                                        │ │ │
│  │ └──────────────────────────────────────────────────────────────────────┘ │ │
│  │                                                                          │ │
│  │ ┌── Right col (col-lg-4): Side panels ────────────────────────────────┐ │ │
│  │ │  ┌─ Status Summary ───────────────────────────────────────────────┐  │ │ │
│  │ │  │  booked   ████████░░░░░░  3/9                                 │  │ │ │  progress
│  │ │  │  planned  ██████░░░░░░░░  4/9                                 │  │ │ │
│  │ │  │  candidate████░░░░░░░░░░  2/9                                 │  │ │ │
│  │ │  └──────────────────────────────────────────────────────────────┘  │ │ │
│  │ │  ┌─ Candidate Stays (needs decision) ───────────────────────────┐  │ │ │
│  │ │  │  Ting Hua Tang    31/12–03/01   [choose]                     │  │ │ │
│  │ │  │  Grand Joli       31/12–03/01   [choose]                     │  │ │ │
│  │ │  └──────────────────────────────────────────────────────────────┘  │ │ │
│  │ │  ┌─ Quick Links ────────────────────────────────────────────────┐  │ │ │
│  │ │  │  Yuanlu (Trip.com) ↗                                         │  │ │ │
│  │ │  │  Santorini Cloud (Trip.com) ↗                                │  │ │ │
│  │ │  └──────────────────────────────────────────────────────────────┘  │ │ │
│  │ └──────────────────────────────────────────────────────────────────────┘ │ │
│  └──────────────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────────────┘
```


## React component tree

```
<App>
 └─ <Layout navbar="Trip Planner" tripSelector={...}>
     └─ <TripDashboard tripId={1}>
         ├─ <TripHeader trip={...} onAdd={...}/>
         ├─ <KpiStrip counts={...}/>
         └─ <Row>
             ├─ <Col lg={8}>
             │   └─ <DayTimeline days={...}>
             │       └─ <DayCard day={...}>
             │           ├─ <TransportBlock legs={...}/>
             │           ├─ <StayBlock stay={...}/>
             │           └─ <ActivityList items={...}/>
             └─ <Col lg={4}>
                 ├─ <StatusSummary counts={...}/>
                 ├─ <CandidateStays stays={...} onChoose={...}/>
                 └─ <QuickLinks links={...}/>
```

## Bootstrap mapping cheat-sheet
| **Region** | **Classes** |
| --- | --- |
| Navbar | `navbar navbar-dark bg-dark` |
| Trip header card | `card p-3 shadow-sm` |
| KPI strip | `row g-3` + `col-md-3` + `card text-center` |
| Body two-col | `row g-3` + `col-lg-8` / `col-lg-4` |
| Day card | `card mb-3` + `card-header d-flex justify-content-between` |
| Transport / Stay / Activity blocks | `list-group list-group-flush` + `list-group-item` |
| Status summary | `progress` + `progress-bar` |
| Side panels | `card mb-3` + `card-header` + `card-body` |

# API endpoints this wireframe needs
GET  /api/trips/:id                 → trip meta
GET  /api/trips/:id/days            → days with nested transport, stay, activities
GET  /api/trips/:id/stays?status=candidate
GET  /api/trips/:id/links
POST /api/trips/:id/stays/:stayId/choose


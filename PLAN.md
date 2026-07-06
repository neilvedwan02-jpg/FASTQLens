# FastQ Lens — Implementation Plan

## Technology Stack

- **Framework:** Electron + TypeScript
- **UI:** HTML/CSS (no frameworks — native DOM for speed and simplicity)
- **Charts:** Chart.js (lightweight, scientific-ready)
- **File parsing:** Native Node.js streams (gzip support via `zlib`)
- **Build:** electron-builder for Windows/Mac/Linux packaging
- **Styling:** Custom CSS with CSS variables for theming

## Architecture

```
fastqlens/
  main/                  # Electron main process
    index.ts             # App entry, window creation
    ipc-handlers.ts      # IPC for file I/O, analysis
    preload.ts           # Secure bridge to renderer
  renderer/              # UI layer
    index.html           # Single page shell
    styles/
      variables.css      # Theme tokens
      base.css           # Reset, typography
      layout.css         # Grid system
      components.css     # Cards, buttons, panels
      charts.css         # Chart containers
    app.ts               # Renderer entry point
    router.ts            # Simple hash router
    views/
      home.ts            # Drop zone, recent files
      analysis.ts        # Main QC workspace
      compare.ts         # Side-by-side comparison
    components/
      sidebar.ts         # File list, groups, exports
      metric-card.ts     # Individual metric display
      warnings-panel.ts  # Right panel warnings
      bottom-strip.ts    # Metadata, status bar
      chart-factory.ts   # Chart.js wrapper
    lib/
      fastq-parser.ts    # Streaming FASTQ reader
      qc-engine.ts       # QC metric calculations
      export.ts          # PDF/CSV export
      store.ts           # Local state persistence
  assets/
    fonts/
    icons/
  package.json
  tsconfig.json
  electron-builder.yml
```

## Implementation Phases

### Phase 1: Project Scaffolding
1. Initialize npm project with TypeScript
2. Set up Electron main process
3. Create basic window with preload
4. Set up CSS architecture (variables, reset, grid)
5. Build hash router for SPA navigation

### Phase 2: Home View
1. Implement drag-and-drop zone with native file picker fallback
2. Build recent files list (persisted in localStorage)
3. Design supported-inputs info panel
4. Wire IPC for file open events

### Phase 3: FASTQ Parser
1. Build line-by-line streaming parser
2. Handle gzip detection (magic bytes)
3. Support single-end and paired-end detection
4. Emit progress events for large files
5. Gracefully handle malformed input

### Phase 4: QC Engine
1. Per-base quality scores (Phred scale)
2. Per-read quality distribution
3. Read length distribution
4. GC content distribution
5. Base composition by position
6. Adapter sequence detection (Illumina adapters)
7. Overrepresented sequence detection
8. Duplication estimation
9. N-content per position
10. File metadata (read count, file size)

### Phase 5: Analysis View
1. Layout: left sidebar / center panel / right panel / bottom strip
2. Render metric cards with status indicators
3. Build Chart.js charts (quality, GC, length, composition)
4. Implement warnings panel with pass/warn/fail logic
5. Bottom strip with file metadata

### Phase 6: Comparison View
1. Multi-file selection
2. Table view of metrics across samples
3. Overlay charts for direct comparison
4. Difference highlighting

### Phase 7: Export
1. PDF export (html2canvas + jsPDF or print-to-pdf)
2. CSV summary export
3. Clipboard copy for key stats

### Phase 8: AI Features (NVIDIA NIM)
1. AI-powered QC interpretation — natural language analysis of metrics
2. Smart recommendations — context-aware suggestions based on data patterns
3. Anomaly detection — AI flags unusual patterns beyond static thresholds
4. Natural language summary — generate human-readable report from metrics
5. Chat interface — ask questions about your data

### Phase 9: Polish
1. Dark/light theme toggle
2. Keyboard shortcuts
3. Session persistence
4. Error handling and edge cases
5. App packaging with electron-builder

## Design Tokens

- **Font:** Inter (system fallback: -apple-system, Segoe UI)
- **Muted blue:** #3B6EB5 (primary accent)
- **Pass green:** #2D8A56
- **Warn amber:** #C07B2A
- **Fail red:** #B53B3B
- **Surface:** #FAFBFC (light) / #1A1D23 (dark)
- **Text:** #1F2937 (light) / #E5E7EB (dark)
- **Border:** #E2E5EA (light) / #2D323B (dark)
- **Radius:** 6px
- **Spacing unit:** 8px

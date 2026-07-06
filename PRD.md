# FastQ Lens — Product Requirements Document

## 1. Product overview

**Title:** FastQ Lens  
**Product type:** Desktop FASTQ quality-control app  
**One-line pitch:** FastQ Lens helps users inspect raw sequencing files quickly with clear quality metrics, contamination warnings, and exportable reports.

## 2. Product purpose

Raw sequencing data is often checked with command-line tools or fragmented reports, which can feel intimidating for beginners and inconvenient for fast review. FastQ Lens makes FASTQ quality control feel visual, approachable, and desktop-native while still covering the key information users need before downstream analysis. It should be useful for students, early-career researchers, and bioinformatics users who want a cleaner way to review FASTQ health without learning a complex pipeline first. [bioinformatics.babraham.ac](https://www.bioinformatics.babraham.ac.uk/projects/fastqc/)

## 3. Target users

- Students learning sequencing basics.
- Research assistants reviewing raw sequencing data.
- Bioinformatics beginners who want a visual QC tool.
- Lab users who need a quick "is this file usable?" check.
- Educators teaching sequence quality concepts.

## 4. Core value proposition

FastQ Lens should turn a raw FASTQ file into a clear quality story. The app should show whether the file looks healthy, where issues may exist, and what the user should inspect next. It should combine immediate visual feedback with a report that can be exported, shared, or used for lab records. [genecodes](http://www.genecodes.com/sequencher-features/next-gen-sequencing/fastqc-quality-control-reports)

## 5. Desktop-first product goals

- Make FASTQ QC approachable without requiring the command line.
- Present the most important metrics in a clean, premium desktop interface.
- Help users catch contamination, poor base quality, and structural problems early.
- Support quick local inspection and report generation.
- Feel like serious scientific software, not a generic AI or web wrapper.

## 6. Primary user flow

1. User opens the desktop app.
2. User drags in one or more FASTQ files.
3. The app parses the files and runs quality checks.
4. The user reviews charts, warnings, and file metadata.
5. The user exports a report or compares files side by side.
6. The user decides whether the data is ready for downstream analysis.

## 7. Main interface design

### Home screen
The home screen should be simple and file-first. It should show:
- a large drag-and-drop area,
- a recent files list,
- a "open file" button,
- and a small panel explaining supported inputs.

### Analysis workspace
Once a file is loaded, the interface should split into:
- **Left sidebar:** file list, sample groups, recent analyses, and export options.
- **Center panel:** charts and metric cards.
- **Right panel:** warnings, interpretive notes, and pass/fail status.
- **Bottom strip:** file metadata, analysis status, and quick compare tools.

The layout should feel like a scientific instrument dashboard, with strong hierarchy and minimal clutter.

## 8. First-launch features

### File ingestion
- Drag-and-drop FASTQ files.
- Open files through a native picker.
- Support single-end and paired-end data.
- Support multiple files for comparison.
- Detect gzip-compressed FASTQ where possible.

### Core QC metrics
- Per-base quality scores.
- Per-read quality distribution.
- Read length distribution.
- GC content distribution.
- Base composition by position.
- Adapter contamination indicators.
- Overrepresented sequence detection.
- Sequence duplication indicators.
- Ambiguous base/N content summary.
- File size and read count statistics. [hbctraining.github](https://hbctraining.github.io/Training-modules/planning_successful_rnaseq/lessons/QC_raw_data.html)

### Warnings and interpretation
- Traffic-light style overall status.
- Clear pass/warn/fail indicators for each metric.
- Short human-readable explanations.
- "What this means" notes for common issues.
- Suggestions for what to inspect next.

### Comparison features
- Compare two FASTQ files.
- Compare multiple samples in a table.
- Highlight metric differences.
- Group samples by run, condition, or batch.
- Show batch-level quality trends.

### Export and sharing
- Export PDF reports.
- Export CSV summaries.
- Export HTML or markdown summaries.
- Copy key stats to clipboard.
- Save session state locally.

### File management
- Recent files list.
- Pin favorite samples.
- Rename samples.
- Tag files by project, run, or condition.
- Search across recent analyses.

## 9. Detailed UI requirements

### File drop experience
The drag-and-drop zone should be prominent and immediately understandable. It should show example file names, supported formats, and a clean empty state.

### Metric cards
Each metric should appear in a compact card with:
- metric name,
- current status,
- a tiny sparkline or plot preview,
- and a short note.

### Charts
Charts should be highly legible and scientific:
- clean axes,
- muted colors,
- no flashy gradients,
- easy comparison between samples,
- hover details for exact values.

### Warnings panel
Warnings should use concise language like:
- low-quality tail detected,
- adapter contamination likely,
- abnormal GC distribution,
- overrepresented sequences present.

Each warning should include a short explanation and a suggested action.

### Report view
The report view should look polished enough to share with collaborators. It should include:
- summary verdict,
- key charts,
- metric table,
- warnings,
- file metadata,
- and export timestamp.

## 10. Advanced features for v1

- Paired-end relationship view.
- Sample grouping and batch labeling.
- Threshold customization for QC flags.
- Read filtering preview.
- Side-by-side metric comparison.
- Saved analysis templates.
- Keyboard shortcuts for power users.
- Offline local caching of results.
- Session restore on app restart.
- Dark and light themes.

## 11. Data model

Each analysis should store:
- sample name,
- file path,
- file type,
- read count,
- average quality,
- length distribution,
- GC distribution,
- contamination flags,
- status labels,
- comparison group,
- export history,
- timestamp.

## 12. Performance and reliability requirements

- Parse files quickly and show progress for large inputs.
- Handle common compressed FASTQ inputs reliably.
- Avoid crashing on malformed files; surface readable errors instead.
- Keep analysis local by default.
- Work smoothly on moderate hardware.

## 13. Non-functional requirements

- Fast response after file import.
- Clear and readable charts.
- Responsive layout for desktop screens.
- Stable file handling.
- Local privacy by default.
- Exportable outputs that look professional.
- Minimal setup for first-time users.

## 14. Design principles

- Scientific clarity over decoration.
- Visual accuracy over gimmicks.
- Helpful interpretation over raw numbers alone.
- Desktop-native polish over browser-like feel.
- Confidence through simplicity.

## 15. Success metrics

- Users can tell whether a FASTQ file is high or low quality within one minute.
- Users can compare samples without confusion.
- Exported reports are easy to share and understand.
- The app feels useful to beginners and credible to technical users.
- A judge or recruiter can grasp the product value quickly in a demo.

## 16. Product positioning

FastQ Lens should be positioned as a fast, friendly quality-control workspace for sequencing data. It should bridge the gap between command-line QC tools and users who want a cleaner visual experience. The product should feel like a compact scientific instrument panel for raw sequencing review.
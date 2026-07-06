# FastQ Lens

A desktop app for quickly checking FASTQ file quality without touching the command line. Drop in your reads, get charts, warnings, and a verdict.

![Screenshot 1](screenshots/screenshot1.png)
![Screenshot 2](screenshots/screenshot2.png)

## Why this exists

I got tired of running FastQC, staring at HTML reports, and piecing together what the warnings actually mean. FastQ Lens is a native desktop app that does the same core checks but keeps everything in one place with a cleaner interface. It's aimed at people who want a fast visual sanity check before moving on to alignment or assembly.

## What it checks

- Per-base quality (with Q20/Q30 reference lines)
- Read length distribution
- GC content distribution
- Base composition across positions
- Adapter contamination (Illumina TruSeq adapters)
- Overrepresented sequences
- Sequence duplication levels
- Ambiguous base (N) content

Each metric gets a pass/warn/fail flag with a short explanation of what it means and what to do about it.

## AI features

There's an optional AI panel that calls NVIDIA's NIM API (Llama 3.1 8B) to interpret your QC results in plain language. You can ask it to explain what a warning means, suggest next steps, or compare samples.

To use it, create a `.env` file in the project root:

```
NIM_API_KEY=nvapi-your-key-here
```

Without the key, everything else still works fine.

## Running it

```bash
npm install
npm start
```

That compiles the TypeScript and opens the Electron window.

## Packaging

```bash
npm run package
```

Builds distributable installers for Windows, Mac, and Linux.

## Tech

Electron, vanilla TypeScript, Chart.js. No React, no webpack, no build pipeline headaches. The renderer is plain DOM manipulation with CSS custom properties for theming.

## License

MIT
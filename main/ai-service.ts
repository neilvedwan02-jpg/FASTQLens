import * as https from 'https';
import * as fs from 'fs';
import * as path from 'path';
import { QcResult } from './qc-engine';

function loadApiKey(): string {
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    const match = content.match(/NIM_API_KEY=(.+)/);
    if (match) return match[1].trim();
  }
  return process.env.NIM_API_KEY || '';
}

const MODEL = 'meta/llama-3.1-8b-instruct';

function buildQcSummary(result: QcResult): string {
  return [
    `Sample: ${result.sampleName}`,
    `Read count: ${result.readCount.toLocaleString()}`,
    `Average quality: ${result.avgQuality.toFixed(2)} (Phred)`,
    `Read length range: ${Math.min(...result.readLengths)}-${Math.max(...result.readLengths)} bp`,
    `Adapter contamination: ${result.adapterScore.toFixed(2)}%`,
    `Duplication rate: ${result.duplicationRate.toFixed(1)}%`,
    `Overall status: ${result.overallStatus}`,
    '',
    'Warnings:',
    ...result.warnings.map(w => `- [${w.status.toUpperCase()}] ${w.message}: ${w.explanation}`),
  ].join('\n');
}

export async function aiInterpretQc(result: QcResult): Promise<string> {
  const apiKey = loadApiKey();
  if (!apiKey) throw new Error('NIM_API_KEY not configured');

  const summary = buildQcSummary(result);
  const prompt = `You are a bioinformatics QC expert. Analyze this FASTQ quality control data and provide a clear, concise interpretation. Focus on: what the metrics mean, whether the data is usable for downstream analysis, and specific recommendations. Be direct and technical but accessible.\n\n${summary}`;

  return callNimApi(prompt, apiKey);
}

export async function aiRecommendNextSteps(result: QcResult): Promise<string> {
  const apiKey = loadApiKey();
  if (!apiKey) throw new Error('NIM_API_KEY not configured');

  const summary = buildQcSummary(result);
  const prompt = `Based on this FASTQ QC report, provide 3-5 specific, actionable next steps the researcher should take. Be concrete (name tools, parameters, cutoffs). Keep it practical.\n\n${summary}`;

  return callNimApi(prompt, apiKey);
}

export async function aiCompareSamples(results: QcResult[]): Promise<string> {
  const apiKey = loadApiKey();
  if (!apiKey) throw new Error('NIM_API_KEY not configured');

  const summaries = results.map(r => buildQcSummary(r)).join('\n\n---\n\n');
  const prompt = `Compare these ${results.length} FASTQ samples. Identify which have the best and worst quality, highlight any batch effects or systematic issues, and recommend which samples are safe to use for downstream analysis.\n\n${summaries}`;

  return callNimApi(prompt, apiKey);
}

export async function aiExplainWarning(warning: string, context: string): Promise<string> {
  const apiKey = loadApiKey();
  if (!apiKey) throw new Error('NIM_API_KEY not configured');

  const prompt = `A researcher got this QC warning from their FASTQ data:\n"${warning}"\n\nContext: ${context}\n\nExplain what this means in plain language, why it happens, and what they should do about it. Be helpful and specific.`;

  return callNimApi(prompt, apiKey);
}

function callNimApi(prompt: string, apiKey: string): Promise<string> {
  const body = JSON.stringify({
    model: MODEL,
    messages: [
      {
        role: 'system',
        content: 'You are an expert bioinformatics scientist specializing in next-generation sequencing quality control. Be concise, accurate, and actionable.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.3,
    max_tokens: 1024,
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: 'integrate.api.nvidia.com',
        path: '/v1/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.choices && parsed.choices[0]) {
              resolve(parsed.choices[0].message.content);
            } else if (parsed.error) {
              reject(new Error(parsed.error.message || 'AI request failed'));
            } else {
              reject(new Error('Unexpected AI response format'));
            }
          } catch (e) {
            reject(new Error('Failed to parse AI response'));
          }
        });
      }
    );

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}
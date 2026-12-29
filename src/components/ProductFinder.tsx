import { useState } from 'react';
import type { Product } from '@/lib/types';
import { catalogs } from '@/lib/catalog';

const jobs: { words: RegExp; question: string; options: (Choice & { match?: RegExp })[] }[] = [
    { words: /\b(pallets?|forks?|forklift|tines?)\b/, question: 'Which fork setup do you need?', options: [
        { label: 'Standard or walk-through frame', page: 8 },
        { label: 'Class III forks', page: 9, match: /class\s*(iii|3)\b/ },
        { label: 'Hydraulic tine adjustment', page: 10, match: /hydraulic/ },
    ] },
    { words: /\b(rocks?|stones?|skeleton)\b/, question: 'How do you want to handle the rocks?', options: [
        { label: 'Separate rocks from soil', page: 6 },
        { label: 'Use replaceable teeth', page: 7, match: /\bct\b|teeth/ },
        { label: 'Grip rocks with a grapple', page: 11, match: /grapple|grip/ },
    ] },
    { words: /\b(hay|straw|bales?|spears?)\b/, question: 'How do you want to lift the bales?', options: [
        { label: 'Grip with a grapple', page: 13, match: /grapple|grip/ },
        { label: 'Lift with spears', page: 14 },
    ] },
    { words: /\b(sweep\w*|brooms?|clean\w*)\b/, question: 'Where should the material go?', options: [
        { label: 'Collect debris in a bucket', page: 15, match: /collect|pickup|pick up/ },
        { label: 'Sweep to one side', page: 16, match: /angle|side/ },
    ] },
    { words: /\bsnow\w*\b/, question: 'For scooping and moving snow', options: [{ label: 'Compare snow bucket widths', page: 5 }] },
    { words: /\b(manure|slurry)\b/, question: 'For handling manure or slurry', options: [{ label: 'Compare bucket sizes', page: 4 }] },
    { words: /cutting edges?|reversible blade/, question: 'For custom dimensions', options: [{ label: 'Review blade measurements', page: 17 }] },
    { words: /\b(grapples?|industrial)\b/, question: 'Which grapple do you need?', options: [
        { label: 'Rock bucket', page: 11 }, { label: 'Industrial bucket', page: 12 }, { label: 'Bale spear', page: 13 },
    ] },
    { words: /\b(buckets?|dirt|soil|gravel|sand|low pro)\b/, question: 'Which bucket style should we look at?', options: [
        { label: 'Standard low profile', page: 1, match: /standard/ },
        { label: 'Extended low profile', page: 2, match: /extended/ },
        { label: 'Heavy duty', page: 3, match: /heavy|severe/ },
    ] },
];

type Choice = { label: string; page: number; id?: string };

function findChoices(input: string, products: Product[], catalog: typeof catalogs[number]): { prompt: string; choices: Choice[] } {
    const query = input.toLowerCase().replace(/-/g, ' ');
    const tokens = query.match(/[a-z0-9]+/g) ?? [];
    const models: Choice[] = [];
    for (const product of products) {
        const [url, number] = product.pdfUrl.split('#page=');
        if (url !== catalog.pdfUrl) continue;
        const model = product.name.split(' - ').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!/[a-z]/.test(model) || !/\d/.test(model)) continue;
        if (tokens.some((token, i) => token === model || token + tokens[i + 1] === model)) {
            models.push({ label: product.name, page: Number(number ?? 1), id: product.id });
        }
    }
    if (models.length) return { prompt: 'Matching models', choices: models };
    const job = jobs.find(job => job.words.test(query));
    if (!job) return { prompt: 'What are you moving or cleaning? Try a material like snow, rocks or hay, or enter a model code.', choices: [] };
    const specific = job.options.filter(option => option.match?.test(query));
    return specific.length === 1
        ? { prompt: 'Catalog match', choices: specific }
        : { prompt: job.question, choices: job.options };
}

export function ProductFinder({ catalog, products, ready, onOpen }: {
    catalog: typeof catalogs[number];
    products: Product[];
    ready: boolean;
    onOpen: (page: number, id?: string) => void;
}) {
    const [input, setInput] = useState('');
    const [question, setQuestion] = useState('');
    const result = question && findChoices(question, products, catalog);

    return (
        <section className="finder" aria-label="Product finder">
            <form onSubmit={event => { event.preventDefault(); setQuestion(input.trim()); }}>
                <label htmlFor="finder-job">What do you need to do?</label>
                <input id="finder-job" type="search" maxLength={200} placeholder="Describe a job or enter a model code" value={input}
                    onChange={event => { setInput(event.target.value); setQuestion(''); }} />
                <button disabled={!input.trim()}>Find attachments ↗</button>
            </form>
            <div aria-live="polite">
                {!result ? <div className="finder-options">Try
                    {['Move pallets', 'Clear rocks', 'Handle hay bales', 'Sweep a yard'].map(example =>
                        <button key={example} onClick={() => { setInput(example); setQuestion(example); }}>{example}</button>)}
                </div> : <>
                    <strong>{result.prompt}</strong>
                    {result.choices.length > 0 && <>
                        <div className="finder-options">
                            {result.choices.map(choice => (
                                <button key={choice.id ?? choice.page} disabled={!ready} onClick={() => onOpen(choice.page, choice.id)}>
                                    {choice.label} · {choice.id ? '' : catalog.pages[choice.page - 1] + ' · '}p. {choice.page} →
                                </button>
                            ))}
                        </div>
                        <p>Confirm machine fit, hydraulic requirements and capacity with Uattach before ordering.</p>
                    </>}
                    <button className="text-button" onClick={() => { setQuestion(''); setInput(''); }}>Start over</button>
                </>}
            </div>
        </section>
    );
}

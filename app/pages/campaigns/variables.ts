import type { TemplateSendSpec } from '../inbox/api';
import type { ContactField, VarMapping, VariableMap } from '../../lib/endpoints/campaigns';

/**
 * Client-side mirror of the backend's campaign variable rules
 * (app/Services/Commerce/CampaignVariables.php + CampaignController). Kept in
 * sync so the send modal rejects the same things the server would — the server
 * stays the authority, this just spares the round-trip and shows a live preview.
 * The mapping types (VariableMap etc.) live with the campaign API shape.
 */

// Re-exported so this page's components keep importing them from here.
export type { ContactField, VarMapping, VariableMap };

const MEDIA_HEADERS = ['IMAGE', 'VIDEO', 'DOCUMENT'];

/** The contact-derived sources a variable may map to (labels for the picker). */
export const CONTACT_FIELDS: { value: ContactField; label: string }[] = [
    { value: 'first_name', label: 'Contact first name' },
    { value: 'full_name', label: 'Contact full name' },
    { value: 'shop_name', label: 'Store name' },
];

export const MAX_FIXED_LENGTH = 200;
export const DEFAULT_FALLBACK = 'there';

/** A "Customer" placeholder is our own stand-in, never a real name. */
const PLACEHOLDER_NAMES = ['customer'];

/**
 * True when a campaign can broadcast this template: a media/dynamic header or a
 * button that needs a parameter can't be filled per-recipient yet (that's the
 * header-authoring roadmap item). Body variables are fine — they get mapped.
 */
export function campaignSendable(spec: TemplateSendSpec | undefined): boolean {
    if (!spec) return true;
    if (MEDIA_HEADERS.includes(spec.header_format)) return false;
    if (spec.header_has_var) return false;
    if (spec.buttons.some((button) => button.needs_param)) return false;
    return true;
}

/**
 * WhatsApp parameter problems in a fixed value (or the fallback), as short
 * phrases naming what to remove. Empty when clean. Mirrors fixedValueProblems().
 */
export function fixedValueProblems(value: string): string[] {
    const problems: string[] = [];
    if (/[\r\n]/.test(value)) problems.push('line breaks');
    if (value.includes('\t')) problems.push('tabs');
    if (/ {5,}/.test(value)) problems.push('runs of more than 4 spaces');
    if ([...value].length > MAX_FIXED_LENGTH) problems.push(`more than ${MAX_FIXED_LENGTH} characters`);
    return problems;
}

/** True when every body variable has a usable mapping entry. */
export function allMapped(bodyVars: string[], mapping: VariableMap): boolean {
    return bodyVars.every((variable) => isMapped(mapping[variable]));
}

export function isMapped(entry: VarMapping | undefined): boolean {
    if (!entry) return false;
    if (entry.source === 'contact_field') return CONTACT_FIELDS.some((field) => field.value === entry.field);
    if (entry.source === 'fixed') return (entry.value ?? '').trim() !== '';
    return false;
}

/** A trimmed, space-collapsed name, or null when it isn't a real name. */
function cleanName(name: string | null | undefined): string | null {
    const collapsed = (name ?? '').replace(/\s+/g, ' ').trim();
    if (collapsed === '') return null;
    if (PLACEHOLDER_NAMES.includes(collapsed.toLowerCase())) return null;
    if (!/\p{L}/u.test(collapsed)) return null; // a phone number / punctuation, not a name
    return collapsed;
}

function firstName(name: string | null | undefined): string | null {
    const clean = cleanName(name);
    if (clean === null) return null;
    return clean.split(' ').find((token) => /\p{L}/u.test(token)) ?? null;
}

/**
 * Resolve one variable for the live preview, against a sample recipient. Mirrors
 * the server's per-recipient resolution (empty contact field → fallback).
 */
export function previewValue(
    entry: VarMapping | undefined,
    sample: { name: string | null },
    shopName: string,
    fallback: string,
): string {
    const resolved = resolve(entry, sample, shopName);
    return resolved === null || resolved === '' ? fallback : resolved;
}

function resolve(entry: VarMapping | undefined, sample: { name: string | null }, shopName: string): string | null {
    if (!entry) return null;
    if (entry.source === 'fixed') return entry.value ?? '';
    if (entry.source === 'contact_field') {
        if (entry.field === 'first_name') return firstName(sample.name);
        if (entry.field === 'full_name') return cleanName(sample.name);
        if (entry.field === 'shop_name') return shopName.trim() || null;
    }
    return null;
}

/** Fill a template body's {{variables}} for the preview. */
export function fillBody(
    body: string,
    bodyVars: string[],
    mapping: VariableMap,
    sample: { name: string | null },
    shopName: string,
    fallback: string,
): string {
    let filled = body;
    for (const variable of bodyVars) {
        const value = previewValue(mapping[variable], sample, shopName, fallback);
        filled = filled.replace(new RegExp(`\\{\\{\\s*${escapeRegExp(variable)}\\s*\\}\\}`, 'g'), value);
    }
    return filled;
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A human summary of one mapping entry, for the detail page ("← EID20"). */
export function mappingSummary(entry: VarMapping | undefined): string {
    if (!entry) return 'not set';
    if (entry.source === 'fixed') return entry.value ?? '';
    const field = CONTACT_FIELDS.find((option) => option.value === entry.field);
    return field ? field.label.toLowerCase() : 'contact field';
}

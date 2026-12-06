// Run against the assembled site so direct entries, canvas copy, snippets,
// font notices and files without extensions get the same review as the home page.
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(process.argv[2] || 'dist');
const errors = [];
const voice = 'Voice reaches up to 1 km in open line of sight.';
const biography = '19 years at Motorola Solutions, senior system architect in the global CTO Group';
const bans = [
  ['calendar year', /(?<![\p{L}\d])(?:19|20)\d{2}(?![\p{L}\d])/u],
  ['named customer, employer or programme', /\b(?:helsinki|jatkasaari|mitsubishi|yazaki|mafat|innofense|verint|mekorot|mobility lab|israeli ministr(?:y|ies)|ministr(?:y|ies) of (?:defen[cs]e|health)|motorola|IDF|COC Wireless)\b/i],
  ['patent count', /(?<![\d.])35\s*\+|\b(?:\d+\s*\+?|twenty|thirty(?:[- ]five)?)\s+patents?\b/i],
  ['dated tenure', /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty)\s*[- ]?years?\b/i],
  ['retired market', /\b(?:automotive|drivers?|driving|cars?|pedestrians?|crossings?|cyclists?|scooters?|escalators?|airports?|aircraft|smart cities|closed compounds?|phone makers?|contact tracing|workplace distancing)\b/i],
  ['retired feature', /\b(?:automat(?:ic(?:ally)?|ed)|trapped(?:[- ]person)?|shelters?|rubble|sdk|oem|city[- ]?wide|whole[- ]city|across (?:a|the)(?: whole)? city|tagged assets?|private[- ]group admission|screen[- ]off wake|wake[- ]?up)\b/i],
  ['current bundle or roadmap feature', /\b(?:voice\s*(?:and|&|\+|plus|with|\/)\s*data|voice[- ]data|data\s*(?:and|&|\+|plus|with|\/)\s*voice|(?:full[- ]?)?duplex|friendly identification)\b/i],
  ['data reach', /\b(?:data|messages?|alerts?)[ -]+(?:range|distance|coverage|can travel|travels?|cross(?:es)?|reaches? (?:up to|across|through|as far))\b|\b(?:range|reach|distance) (?:of|for) (?:the )?(?:data|messages?)\b/i],
  ['unqualified distance or comparison', /\b(?:\d+(?:\.\d+)?|one|two|three|four|five|ten|hundred|thousand)\s*[- ]?(?:km|m|mi|kilo(?:metres?|meters?)|metres?|meters?|miles?)\b|significantly (?:farther|further)|no range figure/i],
  ['unsupported timing', /\b(?:\d+(?:\.\d+)?|a|an|one|two|three|four|five|a few|several|within|in|sub)[ -]?(?:milliseconds?|seconds?|ms)\b|\b\d+(?:\.\d+)?\s*s\b/i],
  ['retired media or messaging offer', /\b(?:voice.{0,12}and media|send(?:s|ing)? (?:a |an )?(?:photos?|clips?|messages?|media)|shar(?:e|es|ing) (?:a |an )?(?:photo|video|media)|addressed messages?|media demonstration|voice.{0,12}data.{0,12}media)\b/i]
];

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const name = join(dir, entry.name);
    return entry.isDirectory() ? files(name) : [name];
  });
}

function normalise(s) {
  return s.replace(/&#(\d+);|&#x([\da-f]+);/gi, (_, dec, hex) =>
    String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)))
    .replace(/&nbsp;|\u00a0/gi, ' ').replace(/&amp;/gi, '&').replace(/&plus;/gi, '+')
    .replace(/[–—‑]/g, '-').normalize('NFD').replace(/\p{M}/gu, '');
}

let scanned = 0;
let patents = 0;
let approvedBio = 0;
for (const file of files(root)) {
  if (['.png', '.webp', '.jpg', '.jpeg', '.woff2'].includes(extname(file).toLowerCase())) continue;
  const name = file.slice(root.length + 1);
  scanned++;
  let source = normalise(readFileSync(file, 'utf8'));
  if (name === 'company.html') {
    patents += source.split('30+ patents').length - 1;
    approvedBio += source.split(biography).length - 1;
    source = source.replaceAll('30+ patents', '').replaceAll(biography, '');
  }
  // These original dates are part of a legal notice and a structured expiry.
  // No file is skipped. Extra dates anywhere in either file still fail.
  if (name === 'fonts/OFL.txt') {
    source = source.replaceAll('Copyright 2021 The Overpass Project Authors', 'The Overpass Project Authors')
      .replace('Version 1.1 - 26 February 2007', 'Version 1.1');
  }
  if (name === '.well-known/security.txt') {
    source = source.replace(/^Expires: \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/m, '');
  }
  source = source.replaceAll('http://www.w3.org/2000/svg', 'svg')
    .replace(/\b[\w.-]*?(?:19|20)\d{2}[\w.-]*\.(?:png|webp|jpe?g|svg|pdf|html|css|js|woff2?)\b/gi, 'filename');
  // Literal map coordinates in the original hillside drawing.
  if (name === 'sims/demos-team/sim.js') {
    source = source.replace('[1160, 2000]', 'streamEndpoint').replace('W(TRACK, 2000, -14)', 'receiver');
  }
  // Search the raw attributes, comments and scripts as well as what readers
  // see when inline markup splits a sentence.
  const views = /\.(?:html?|svg)$/i.test(name)
    ? [source.replace(/<[^>]+>/g, ' '), ...(source.match(/<[^>]+>/g) || [])]
    : [source];
  for (let view of views) {
    view = view.replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').replaceAll(voice, '');
    for (const [reason, rule] of bans) {
      // CSS transition durations and time units are presentation values.
      if (reason === 'unsupported timing' && name.endsWith('.css')) {
        const cssCopy = [...view.matchAll(/(?:content\s*:\s*["']([^"']*)|\/\*([\s\S]*?)\*\/)/gi)]
          .map(match => match[1] || match[2]).join(' ');
        if (!rule.test(cssCopy)) continue;
      }
      const match = view.match(rule);
      if (match) errors.push(name + ' — ' + reason + ' — ' + match[0]);
    }
  }
}
if (patents !== 1 || approvedBio !== 1) errors.push('Company must contain the approved bio and patent count once each.');
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else {
  console.log('String checks passed across ' + scanned + ' published text files.');
}

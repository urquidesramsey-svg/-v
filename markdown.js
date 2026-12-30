// Intentionally small, dependency-free subset. Escape first; no links, images or raw HTML.
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function inline(s){return s.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');}
export function renderMarkdown(text){
 const lines=escapeHTML(text).split(/\r?\n/);let code=false;const out=[];
 for(const line of lines){if(/^```/.test(line)){out.push(code?'</code></pre>':'<pre><code>');code=!code;continue;}if(code){out.push(line+'\n');continue;}const h=/^(#{1,4})\s+(.+)$/.exec(line);if(h){const n=Math.min(h[1].length+2,6);out.push(`<h${n}>${inline(h[2])}</h${n}>`);}else if(/^[-*] /.test(line))out.push(`<p class="md-list">• ${inline(line.slice(2))}</p>`);else if(line.startsWith('&gt; '))out.push(`<blockquote>${inline(line.slice(5))}</blockquote>`);else out.push(line?`<p>${inline(line)}</p>`:'<br>');}
 if(code)out.push('</code></pre>');return out.join('');
}

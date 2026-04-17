import fs from 'fs/promises';

async function run() {
  const html = await fs.readFile('scratch_html.txt', 'utf8');
  
  const allLis = html.match(/<li>([\s\S]*?)<\/li>/g);
  if(allLis) {
    const parsed = allLis
      .map(li => li.replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' '))
      .filter(t => t.includes('전공') || t.includes('학위') || t.includes('교수') || t.includes('학부') || t.includes('학과'));
    console.log(parsed.join('\n'));
  }

  // Also print all text inside <div class="infoDetailL"> or infoDetail
  const infoMatch = html.match(/<div class="infoDetail[^>]*>([\s\S]*?)<\/div>/g);
  if (infoMatch) {
     console.log("INFO DETAIL divs:", infoMatch.length);
  }
}
run();

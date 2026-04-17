async function run() { 
  try { 
    const res = await fetch('http://localhost:5173/api/riss/link?id=T17156344'); 
    const html = await res.text(); 
    const infoDetailLMatch = html.match(/<div class="infoDetailL"[^>]*>([\s\S]*?)<\/div>/); 
    if(infoDetailLMatch) { 
      const lis = infoDetailLMatch[1].match(/<li>([\s\S]*?)<\/li>/g); 
      if(lis) { 
        lis.forEach(li => console.log('INFO:', li.replace(/<[^>]+>/g, '').trim().replace(/\s+/g, ' '))); 
      } 
    } else { 
      console.log('No infoDetailL match'); 
    } 
  } catch(e) { 
    console.error(e); 
  } 
} 
run();

"use strict";

const RosterShare = (() => {
  // v1 uses "~" between rows and "." between fields. Names are permanent base-36 codes
  // or literal UTF-8 in base64url. A row containing only a number repeats an earlier entry.
  const ids = new Map(SHARE_NAMES_V1.map((name,index)=>[name,index.toString(36)]));
  const prefix="#r1=", legacy="#roster=", maxLength=2000000;
  const matches = hash => hash.startsWith(prefix) || hash.startsWith(legacy);
  const invalid = () => new Error(I18n.t("Неизвестный формат или армейский список."));
  function number(token) {
    if (!/^[0-9a-z]+$/.test(token)) throw invalid();
    const n=parseInt(token,36);
    if (!Number.isSafeInteger(n)) throw invalid();
    return n;
  }
  function encodeText(text) {
    const bytes=new TextEncoder().encode(text);
    return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join("")).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  }
  function decodeText(token) {
    const bytes=Uint8Array.from(atob(token.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
    return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  }
  const nameCode = name => ids.get(name) ?? "-"+encodeText(name);
  function readName(token) {
    if (token.startsWith("-")) return decodeText(token.slice(1));
    const name=SHARE_NAMES_V1[number(token)];
    if (name===undefined) throw invalid();
    return name;
  }
  function encode(raw,roster) {
    // Keep the #r1 header width and the original 0/1 meaning for official lists.
    const mask=(roster.enabledStages.includes("Developmental")?1:0) | (roster.enabledStages.includes("Experimental")?2:0);
    const header=[nameCode(raw.army),raw.budget.toString(36),encodeText(raw.revision ?? ""),encodeText(raw.title),mask];
    const rows=[header.join(".")], seen=new Map();
    for (const [index,e] of roster.entries.entries()) {
      const options=Roster.options(e.form);
      const choices=options.flatMap((opt,i)=>{
        const qty=e.counts[i];
        if (!opt.legacyQuantity && qty===(opt.initial ?? opt.min ?? 0)) return [];
        const fields=[nameCode(opt.name)];
        const duplicate=options.findIndex(o=>o.name===opt.name)!==i;
        if (qty!==1 || duplicate) fields.push(qty.toString(36));
        if (duplicate) fields.push(i.toString(36));
        return [fields.join("!")];
      });
      const fields=[nameCode(e.section),nameCode(e.name),choices.join(","),encodeText(e.customName || ""),encodeText(e.description || "")];
      while (fields.at(-1)==="") fields.pop();
      const row=fields.join(".");
      if (seen.has(row)) rows.push(seen.get(row).toString(36));
      else { rows.push(row); seen.set(row,index); }
    }
    const hash=prefix+rows.join("~");
    if (hash.length>maxLength) throw new Error(I18n.t("Слишком длинная ссылка."));
    return hash;
  }
  function decode(hash) {
    if (hash.length>maxLength+legacy.length) throw invalid();
    if (hash.startsWith(legacy)) return JSON.parse(decodeText(hash.slice(legacy.length)));
    if (!hash.startsWith(prefix)) throw invalid();
    const [header,...rows]=hash.slice(prefix.length).split("~",3002);
    const fields=header.split(".");
    if (rows.length>3000 || fields.length!==5 || !["0","1","2","3"].includes(fields[4])) throw invalid();
    const [army,budget,revision,title,mask]=fields;
    const item={version:1,army:readName(army),budget:number(budget),...(revision?{revision:decodeText(revision)}:{}),title:decodeText(title),
      enabledStages:Roster.stageNames.filter((stage,i)=>Number(mask) & (1<<i)),entries:[]};
    for (const row of rows) {
      if (!row.includes(".")) {
        const original=item.entries[number(row)];
        if (!original) throw invalid();
        item.entries.push({...original});
        continue;
      }
      const parts=row.split(".");
      if (parts.length>5) throw invalid();
      const [section,name,options,customName,description]=parts;
      const choices=options ? options.split(",").map(token=>{
        const fields=token.split("!");
        if (fields.length>3) throw invalid();
        const [code,qty,index]=fields;
        const choice=[readName(code),qty===undefined?1:number(qty)];
        if (index!==undefined) choice.push(number(index));
        return choice;
      }) : [];
      item.entries.push({section:readName(section),name:readName(name),choices,
        ...(customName?{customName:decodeText(customName)}:{}),...(description?{description:decodeText(description)}:{})});
    }
    return item;
  }
  return {matches,encode,decode};
})();

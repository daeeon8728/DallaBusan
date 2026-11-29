export function loadStartSearchConfig(source:Readonly<Record<string,string|undefined>>=process.env){
 const endpoint=new URL(source.START_SEARCH_URL||'https://photon.komoot.io/api/');
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash)throw Error('Invalid place search endpoint');
 return {endpoint:endpoint.href,userAgent:'DallaBusan/1.0 (+https://dallabusan.com)'};
}

export function badgeAppearance(id:string){
 let hash=2166136261;
 for(const char of id){hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;}
 return {shape:hash%6,palette:(hash>>>4)%8,symbol:(hash>>>9)%5,stars:2+(hash>>>14)%4,code:id.replace('managed-','').toUpperCase().slice(-8)};
}

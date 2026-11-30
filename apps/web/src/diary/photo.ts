import {PhotoSchema} from './model.js';
export async function preparePhoto(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('photo');
 const url=URL.createObjectURL(file),image=new Image();
 try{
  image.src=url;await image.decode();if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>80000000)throw Error('photo');
  const canvas=document.createElement('canvas'),ratio=Math.min(1,1280/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('photo');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.8,.65,.45]){const value=PhotoSchema.safeParse(canvas.toDataURL('image/jpeg',quality));if(value.success)return value.data;}
  throw Error('photo');
 }finally{image.src='';URL.revokeObjectURL(url);}
}

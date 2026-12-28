/* GPU working textures for the inspection viewer. Source atlases remain intact;
   every model map is prepared at 2048² before its first upload. UVs and the
   original colour/data encoding are preserved, including alternate liveries. */
import * as T from './vendor/three.min.js';

export const MODEL_TEXTURE_SIZE=2048;
export const isModelTexture=path=>/^assets\/models\/[^/]+\/[^/]+\.webp(?:[?#].*)?$/.test(path);

export async function prepareModelTexture(texture,{srgb=false,anisotropy=8}={}){
  const source=texture.image,w=source?.naturalWidth||source?.width,h=source?.naturalHeight||source?.height;
  if(!w||!h)throw new Error('Model texture has no decoded pixels');
  const size=MODEL_TEXTURE_SIZE;
  let bitmap=null;
  if(w!==size||h!==size){
    if(typeof createImageBitmap==='function'){
      try{
        bitmap=await createImageBitmap(source,{resizeWidth:size,resizeHeight:size,resizeQuality:'high',
          imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
        if(bitmap.width!==size||bitmap.height!==size){bitmap.close();bitmap=null;}
      }catch{ /* Older engines may not implement bitmap resize options. */ }
    }
    if(bitmap){
      texture.image=bitmap;
      let closed=false;
      texture.addEventListener('dispose',()=>{if(!closed){bitmap.close();closed=true;}});
    }else{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      const context=canvas.getContext('2d',{alpha:false});
      if(!context)throw new Error('The browser could not prepare the model texture');
      context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
      context.drawImage(source,0,0,size,size);texture.image=canvas;
    }
  }
  texture.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  texture.flipY=false;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.anisotropy=Math.max(1,Math.min(16,anisotropy||1));
  texture.userData.hoaTexture={source:[w,h],working:[size,size],role:srgb?'colour':'data'};
  texture.needsUpdate=true;
  return texture;
}

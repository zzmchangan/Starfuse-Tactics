import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const root=process.argv[2]||'..';
for(const n of [1,2,3]){
 const raw=fs.readFileSync(path.join(root,'model','paladin-'+n+'.glb'));
 const gl=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
 const scene=gl.scene,bones=[],boxes=[];
 scene.traverse(o=>{if(o.isBone)bones.push(o);if(o.isSkinnedMesh){o.computeBoundingBox();boxes.push(o.boundingBox)}});
 assert.equal(bones.length,26);assert.equal(gl.animations.length,8);
 const feet=['Boot_R','Boot_L'].map(name=>scene.getObjectByName(name));
 const floor=feet[0].getWorldPosition(new T.Vector3()).y;
 let greatest=0;
 for(const clip of gl.animations){
  const mixer=new T.AnimationMixer(scene);const action=mixer.clipAction(clip);action.play();
  for(let i=0;i<60;i++){
    mixer.setTime(i/60*clip.duration);scene.updateMatrixWorld(true);
    const rootPos=scene.getObjectByName('Root').getWorldPosition(new T.Vector3());
    assert(rootPos.length()<1e-6);
    const h=feet.map(f=>f.getWorldPosition(new T.Vector3()).y-floor);
    if(clip.name!=='Fall')greatest=Math.max(greatest,Math.abs(Math.min(...h)));
    if(!['Walk','Fall'].includes(clip.name))assert(Math.max(...h.map(Math.abs))<.001);
    for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite));
  }
  mixer.stopAllAction()
 }
 console.log('Tier',n,'clips',gl.animations.length,'max stance ankle drift',greatest.toFixed(4));
 assert(greatest<.004);
}

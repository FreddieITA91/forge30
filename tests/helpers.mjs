import {validateProfile} from '../engine/profile.mjs';
export const ALL=['bilanciere','manubri','cavi','macchine','panca','sbarra'];
export const profile=(o={})=>validateProfile({age:35,height:178,weight:84,sex:'m',level:'intermedio',goal:'ricomposizione',week:[0,1,3,4],minutes:60,equipment:ALL,...o});

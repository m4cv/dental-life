import { Loader } from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { getModel, type ModelKey } from './download'

/** For useLoader: `useLoader(ModelLoader, 'people')`. The bytes come from engine/download.ts, which outlasts a weak connection. */
export class ModelLoader extends Loader<GLTF, ModelKey> {
  load(key: ModelKey, onLoad: (gltf: GLTF) => void, _onProgress?: unknown, onError?: (e: unknown) => void): void {
    getModel(key)
      .then((data) => new GLTFLoader().parseAsync(data, ''))
      .then(onLoad, onError)
  }
}

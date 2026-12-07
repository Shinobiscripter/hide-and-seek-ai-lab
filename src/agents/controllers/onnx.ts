import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { z } from 'zod';
import type { Action, Observation, Policy } from '../../simulation/types';
import type { InferenceSession } from 'onnxruntime-web';
export const metadataSchema = z
  .object({
    contract: z.literal('hsl-v1'),
    name: z.string().min(1).max(80),
    description: z.string().max(500),
    training: z.enum(['trained', 'unverified', 'test-fixture']),
    algorithm: z.string().max(80),
    trainingSteps: z.number().int().nonnegative(),
    evaluation: z.string().max(1000),
  })
  .strict();
export type ModelMetadata = z.infer<typeof metadataSchema>;
export class OnnxPolicy implements Policy {
  type = 'ONNX Policy' as const;
  disposed = false;
  private constructor(
    private session: InferenceSession,
    public metadata: ModelMetadata,
    private ort: typeof import('onnxruntime-web'),
  ) {}
  static async load(bytes: ArrayBuffer, metadata: unknown) {
    const meta = metadataSchema.parse(metadata);
    if (bytes.byteLength > 50 * 1024 * 1024) throw new Error('Model must be under 50 MB');
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = { wasm: wasmUrl };
    const session = await ort.InferenceSession.create(bytes, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    });
    try {
      if (
        session.inputNames.length !== 1 ||
        session.inputNames[0] !== 'observations' ||
        session.outputNames.length !== 1 ||
        session.outputNames[0] !== 'actions'
      )
        throw new Error('Expected observations → actions tensors');
      const input = session.inputMetadata[0],
        output = session.outputMetadata[0];
      if (
        !input.isTensor ||
        input.type !== 'float32' ||
        input.shape.length !== 2 ||
        input.shape[0] !== 1 ||
        input.shape[1] !== 48
      )
        throw new Error('Expected float32 observations [1,48]');
      if (
        !output.isTensor ||
        output.type !== 'float32' ||
        output.shape.length !== 2 ||
        output.shape[0] !== 1 ||
        output.shape[1] !== 4
      )
        throw new Error('Expected float32 actions [1,4]');
      const p = new OnnxPolicy(session, meta, ort);
      await p.run(new Float32Array(48));
      return p;
    } catch (e) {
      await session.release();
      throw e;
    }
  }
  async run(data: Float32Array): Promise<Action> {
    if (this.disposed) throw new Error('Policy released');
    const result = await this.session.run({
      observations: new this.ort.Tensor('float32', data, [1, 48]),
    });
    try {
      const tensor = result.actions;
      if (tensor.type !== 'float32' || tensor.dims.join(',') !== '1,4')
        throw new Error('Invalid output shape');
      const a = Array.from(tensor.data as Float32Array);
      if (a.length !== 4 || !a.every(Number.isFinite)) throw new Error('Invalid action values');
      return { x: a[0], z: a[1], turn: a[2], interact: a[3] };
    } finally {
      for (const t of Object.values(result)) t.dispose();
    }
  }
  select(obs: Observation) {
    return this.run(obs.tensor);
  }
  async dispose() {
    if (this.disposed) return;
    this.disposed = true;
    await this.session.release();
  }
}

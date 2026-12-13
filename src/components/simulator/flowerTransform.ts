import { Matrix4, Quaternion, Vector3 } from 'three'
import type { FlowerId } from '../../types/bouquet'
import type { StemPlacement } from './bouquetPlacement'

const up = new Vector3(0, 1, 0)

export function stemMatrix({ base, tip, turn }: StemPlacement, flowerId: FlowerId) {
  const position = new Vector3(...base)
  const direction = new Vector3(...tip).sub(position)
  const length = direction.length()
  const orientation = new Quaternion().setFromUnitVectors(up, direction.normalize())
  orientation.multiply(new Quaternion().setFromAxisAngle(up, Math.sin(turn) * 0.62))
  // Uniform scaling keeps the supplied lily's proportions as its stem grows.
  const width = flowerId === 'lily' ? length : flowerId === 'statice' ? 1.78 : 2.35
  return new Matrix4().compose(position, orientation, new Vector3(width, length, width))
}

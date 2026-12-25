// A letter box between the game's rules and the player rig: move her (waking up, a saved game) or the car. The rig opens it once a frame
// and leaves where the car stands and which way she faces, for the map and the saved game.
export interface RigOrder {
  at?: { x: number; z: number; heading: number; cam?: number }
  car?: { x: number; z: number; heading: number }
  /** She lies asleep in her bed and wakes up; `skip` jumps to the end of it. */
  wake?: boolean
  skip?: boolean
}
let waiting: RigOrder | null = null
export const rigOrder = {
  car: { x: 0, z: 0, heading: 0 },
  heading: 0,
  give: (o: RigOrder): void => {
    waiting = { ...waiting, ...o }
  },
  take: (): RigOrder | null => {
    const o = waiting
    waiting = null
    return o
  },
}

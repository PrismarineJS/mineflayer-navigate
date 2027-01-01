const assert = require('assert')
const EventEmitter = require('events').EventEmitter
const vec3 = require('vec3')
const navigatePlugin = require('../')

function createMockBot (blockResolver) {
  const bot = new EventEmitter()
  bot.entity = {
    position: vec3(0, 64, 0),
    height: 1.62
  }
  bot.blockAt = blockResolver
  bot.lookAt = function () {}
  bot.setControlState = function () {}
  bot.clearControlStates = function () {}
  navigatePlugin()(bot)
  return bot
}

// 1. Unloaded chunks returning null (including overhead point.offset(0, 2, 0)) return noPath instead of throwing.
const unloadedBot = createMockBot(function () {
  return null
})
const unloadedResult = unloadedBot.navigate.findPathSync(vec3(5, 64, 0), { timeout: 200 })
assert.strictEqual(unloadedResult.status, 'noPath')

// 2. Loaded corridor bordered by unloaded null columns and null overhead cells succeeds cleanly.
const partialBot = createMockBot(function (pt) {
  if (pt.z !== 0 || pt.x < 0 || pt.x > 3) return null
  if (pt.y === 63) return { type: 1, boundingBox: 'block' }
  if (pt.y === 64 || pt.y === 65) return { type: 0, boundingBox: 'empty' }
  return null
})
const partialResult = partialBot.navigate.findPathSync(vec3(3, 64, 0), { timeout: 500 })
assert.strictEqual(partialResult.status, 'success')
assert.ok(partialResult.path.length >= 2)

// 3. Null faceBlock during neighbor water check does not throw if a chunk unloads mid-search.
let readsAtHead = 0
const unloadingHeadBot = createMockBot(function (pt) {
  if (pt.z !== 0 || pt.x < 0 || pt.x > 1) return null
  if (pt.y === 63) return { type: 1, boundingBox: 'block' }
  if (pt.y === 64) return { type: 0, boundingBox: 'empty' }
  if (pt.y === 65 && pt.x === 1) {
    readsAtHead += 1
    return readsAtHead === 1 ? { type: 0, boundingBox: 'empty' } : null
  }
  if (pt.y === 65) return { type: 0, boundingBox: 'empty' }
  return null
})
const unloadingHeadResult = unloadingHeadBot.navigate.findPathSync(vec3(1, 64, 0), { timeout: 500 })
assert.strictEqual(unloadingHeadResult.status, 'success')

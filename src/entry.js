import { boot } from './game.js'
const el = (id) => document.getElementById(id)
boot()
  .then((app) => requestAnimationFrame(app.frame))
  .catch((e) => {
    console.error(e)
    el('loader').hidden = false
    el('load-text').textContent =
      'The set couldn’t start. Check that WebGL 2 and WebAssembly are enabled, then reload.'
    el('loader').insertAdjacentHTML(
      'beforeend',
      '<button type="button" class="hard-button" id="retry">Try again</button><a href="../">Show page</a>'
    )
    el('retry').onclick = () => location.reload()
  })

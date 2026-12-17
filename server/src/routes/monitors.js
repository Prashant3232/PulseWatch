const router = require('express').Router();
const c = require('../controllers/monitorController');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { monitorSchema, monitorUpdateSchema, pauseSchema } = require('../validators/schemas');

router.use(auth);
router.get('/', c.list);
router.post('/', validate(monitorSchema), c.create);
router.get('/:id/export', c.exportChecks);
router.get('/:id', c.getOne);
router.put('/:id', validate(monitorUpdateSchema), c.update);
router.patch('/:id/pause', validate(pauseSchema), c.setPaused);
router.post('/:id/check', c.checkNow);
router.delete('/:id', c.remove);

module.exports = router;

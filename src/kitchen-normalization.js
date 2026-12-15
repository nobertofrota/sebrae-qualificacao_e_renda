'use strict';
const R=require('./kitchen-resolver');
const registry=require('../data/kitchens/registry.json');
const {key}=require('./kitchen-match');
function normalizeKitchens(data){return R.resolve(data,registry).data}
module.exports={normalizeKitchens,key};

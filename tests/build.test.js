'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const build = require('../build');
const {Script} = require('node:vm');
test('offline build contains every script and referenced control exactly once',()=>{
  const html=build();
  assert.doesNotMatch(html,/<script src=|<link rel="stylesheet"|@import url|fetch\(/i);
  const ids=[...html.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for (const [,id] of html.matchAll(/(?<!\.)\b(?:get|on)\('([\w-]+)'/g))assert.ok(ids.includes(id),id);
  const scripts=[...html.matchAll(/<script>([\s\S]+?)<\/script>/g)];
  assert.equal(scripts.length,5);
  for(const [,source] of scripts)assert.doesNotThrow(()=>new Script(source));
  assert.equal(build(),html);
});

#!/bin/sh
# Assemble a clean local publish tree. The reviewed hillside scene in this
# checkout is canonical. Sibling scene catalogues cannot add public routes.
set -eu
cd "$(dirname "$0")"
stage=$(mktemp -d .site-stage.XXXXXX)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/sims/demos-team" "$stage/simkit"
cp sims/demos-team/index.html sims/demos-team/sim.js "$stage/sims/demos-team/"
cp simkit/simkit.css simkit/simkit.js "$stage/simkit/"
cp -R .well-known css fonts img js "$stage/"
cp ./*.html _headers _redirects "$stage/"
rm -rf dist
mv "$stage" dist

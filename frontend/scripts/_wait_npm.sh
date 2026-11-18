#!/bin/sh
i=0
while [ "$i" -lt 60 ]; do
  if pgrep -f "npm ci|npm install" >/dev/null 2>&1; then
    echo "waiting_npm $i"
    sleep 5
    i=$((i + 1))
  else
    break
  fi
done
echo DONE
ls -la node_modules/.bin/next || true
ls node_modules/@phosphor-icons/react/package.json || true
ls node_modules/framer-motion/package.json || true
ps aux | head -15

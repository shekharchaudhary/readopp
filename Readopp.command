#!/bin/zsh
cd "${0:A:h}" || exit 1
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
  nvm use 24 --silent || exit 1
fi
url="http://127.0.0.1:3218"
ready() {
  curl -fsS --max-time 2 "$url/" 2>/dev/null | grep -q 'Personal workspace'
}
if ready; then
  open "$url"
  exit 0
fi
(
  for i in {1..120}; do
    if ready; then
      open "$url"
      break
    fi
    sleep 1
  done
) &
exec npm run personal

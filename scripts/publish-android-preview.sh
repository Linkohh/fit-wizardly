#!/usr/bin/env bash
set -euo pipefail

if [[ $GITHUB_REPOSITORY != Linkohh/fit-wizardly || $GITHUB_EVENT_NAME != push ||
      $GITHUB_REF != refs/heads/preview_b ]]; then
  echo "Refusing to publish outside a preview_b push." >&2
  exit 1
fi

tag=android-preview-b
apk=FitWizard-preview_b.apk
api="repos/$GITHUB_REPOSITORY"
web="https://github.com/$GITHUB_REPOSITORY"
build=$GITHUB_RUN_NUMBER
checksum=$(sha256sum "$apk" | cut -d' ' -f1)
notes=$(cat <<EOF
Android build $build

[Download the Android APK]($web/releases/download/$tag/$apk) · [Source commit]($web/commit/$GITHUB_SHA)

Install this preview manually the first time. Future builds prompt you to download updates.
If Android reports a conflict with the original debug APK, sync your workouts before uninstalling it. Uninstalling erases local data.

SHA-256 \`$checksum\`

![Scan to download FitWizard for Android](https://raw.githubusercontent.com/Linkohh/fit-wizardly/preview_b/docs/fitwizard-preview-b-qr.png)
EOF
)

is_current() {
  local head
  head=$(gh api "$api/git/ref/heads/preview_b" --jq '.object.sha') || exit 1
  [[ $head == "$GITHUB_SHA" ]] || { echo "Skipping superseded commit $GITHUB_SHA."; return 1; }
}

release() {
  gh release "$@" --repo "$GITHUB_REPOSITORY"
}

rename_asset() {
  gh api --silent -X PATCH "$api/releases/assets/$1" -f "name=$2"
}

delete_asset() {
  gh api --silent -X DELETE "$api/releases/assets/$1"
}

is_current || exit 0
id=$(gh api --paginate "$api/releases?per_page=100" --jq '.[] | select(.tag_name == "android-preview-b") | .id')
if [[ -z $id ]]; then
  release create "$tag" "$apk" --target "$GITHUB_SHA" --prerelease --latest=false \
    --title "FitWizard for Android (preview_b)" --notes "$notes"
  exit 0
fi

previous=$(gh api "$api/releases/$id")
current=$(jq -er 'select(.prerelease and (.draft | not)) | .body | capture("^Android build (?<code>[0-9]+)(\\n|$)").code' <<<"$previous")
if (( build <= current )); then
  echo "Already serving Android build $current."
  exit 0
fi

old_id=$(jq -er --arg name "$apk" '.assets[] | select(.name == $name) | .id' <<<"$previous")
suffix="$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
stage="staged-$suffix.apk"
cp "$apk" "$stage"
release upload "$tag" "$stage"
new_id=$(gh api "$api/releases/$id/assets" --paginate | jq -ser --arg name "$stage" \
  '.[][] | select(.name == $name and .state == "uploaded") | .id')

# Keep the last working APK until both the new file and the release notes are live.
backed_up=false
rollback() {
  delete_asset "$new_id" || echo "Failed to remove asset $new_id." >&2
  if [[ $backed_up == true ]]; then
    rename_asset "$old_id" "$apk" || echo "Restore asset $old_id as $apk manually." >&2
  fi
}
trap rollback EXIT
digest=$(gh api "$api/releases/assets/$new_id" --jq '.digest')
[[ $digest == "sha256:$checksum" ]] || { echo "Uploaded APK checksum mismatch." >&2; exit 1; }
is_current || exit 0
rename_asset "$old_id" "previous-$suffix.apk"
backed_up=true
rename_asset "$new_id" "$apk"
release edit "$tag" --notes "$notes" --prerelease --latest=false
trap - EXIT
delete_asset "$old_id"

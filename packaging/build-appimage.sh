#!/usr/bin/env bash
set -euo pipefail
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
[[ ! ${TV_BOOTSTRAP_FILE+x} ]] || { echo 'PACKAGE_BOOTSTRAP_UNSUPPORTED: only pinned generic material archives are accepted.' >&2; exit 64; }
[[ $(uname -m) == x86_64 ]] || { echo 'This preview builder requires Linux x86_64.' >&2; exit 64; }
for tool in node curl python3 sha256sum tar xz readelf; do command -v "$tool" >/dev/null; done
VERSION=$(node -p 'require(process.argv[1]).version' "$ROOT/package.json")
[[ "$VERSION" =~ ^[0-9][a-zA-Z0-9.+-]{0,79}$ ]] || exit 64
REVISION=${SOURCE_REVISION:-$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || printf local)}
[[ "$REVISION" =~ ^([a-f0-9]{40}|local)$ ]] || exit 64
EPOCH=${SOURCE_DATE_EPOCH:-0}
[[ "$EPOCH" =~ ^[0-9]{1,12}$ ]] || exit 64
CACHE=${APPIMAGE_CACHE_DIR:-"$ROOT/build/appimage-cache"}
DIST=${DIST_DIR:-"$ROOT/dist"}
mkdir -p "$ROOT/build" "$CACHE" "$DIST"
WORK=$(mktemp -d "$ROOT/build/appimage-XXXXXXXX")
APPDIR="$WORK/MagentaTVTV.AppDir"
NAME="MagentaTV-TV-Linux-${VERSION}-x86_64"
[[ ! -e "$DIST/$NAME.AppImage" ]] || { echo 'Artifact already exists. Use a fresh DIST_DIR.' >&2; exit 73; }

verify() { printf '%s  %s\n' "$1" "$2" | sha256sum --check --status; }
download() {
    local name=$1 digest=$2 url=$3 override=${4:-} target
    target="$CACHE/$name"
    if [[ -n "$override" ]]; then
        verify "$digest" "$override" || { echo "Checksum mismatch: $name" >&2; exit 65; }
        printf '%s\n' "$override"; return
    fi
    if [[ ! -f "$target" ]] || ! verify "$digest" "$target"; then
        local temporary="$target.part.$$"
        curl --fail --location --retry 3 --connect-timeout 20 --max-time 300 --proto '=https' \
          -H 'Accept: application/octet-stream' "$url" -o "$temporary" >&2
        verify "$digest" "$temporary" || { rm -f -- "$temporary"; echo "Checksum mismatch: $name" >&2; exit 65; }
        mv -- "$temporary" "$target"
    fi
    printf '%s\n' "$target"
}
mapfile -t INPUTS < <(node - "$ROOT/packaging/tooling.json" <<'NODE'
const m=require(process.argv[2]);
for(const key of ['electron','appimagetool','runtime']) {
  const v=m[key]; console.log([v.filename,v.sha256,v.url].join('\t'));
}
NODE
)
IFS=$'\t' read -r file digest url <<< "${INPUTS[0]}"
ELECTRON=$(download "$file" "$digest" "$url" "${ELECTRON_ARCHIVE:-}")
IFS=$'\t' read -r file digest url <<< "${INPUTS[1]}"
TOOL=$(download "$file" "$digest" "$url" "${APPIMAGETOOL_PATH:-}")
IFS=$'\t' read -r file digest url <<< "${INPUTS[2]}"
RUNTIME=$(download "$file" "$digest" "$url" "${APPIMAGE_RUNTIME_PATH:-}")
mkdir -p "$APPDIR/opt/electron" "$APPDIR/opt/magentatv-tv" "$WORK/runtime-sources"
# stage-app requires a new directory so partially built applications cannot leak
# into a later package. The parent AppDir remains this build's private workspace.
rmdir "$APPDIR/opt/magentatv-tv"
node "$ROOT/packaging/stage-app.cjs" "$APPDIR/opt/magentatv-tv" "$REVISION"
mapfile -t PROVIDER_FILES < <(node - "$ROOT/src/provider-materials.json" <<'NODE'
const m=require(process.argv[2]); for (const key of ['frontend','config']) console.log(m[key].filename);
NODE
)
FRONTEND=${MAGENTA_FRONTEND_ARCHIVE:-"$ROOT/build/distribution-inputs/${PROVIDER_FILES[0]}"}
CONFIG=${MAGENTA_CONFIG_ARCHIVE:-"$ROOT/build/distribution-inputs/${PROVIDER_FILES[1]}"}
python3 "$ROOT/packaging/stage-provider.py" --manifest "$ROOT/src/provider-materials.json" \
  --frontend "$FRONTEND" --config "$CONFIG" --destination "$APPDIR/opt/magentatv-tv"
python3 - "$ELECTRON" "$APPDIR/opt/electron" "$ROOT/packaging/tooling.json" "$ROOT/scripts/runtime.json" <<'PY'
import hashlib,json,pathlib,sys,zipfile
archive,dest=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2])
with zipfile.ZipFile(archive) as z:
    for member in z.infolist():
        p=pathlib.PurePosixPath(member.filename)
        if p.is_absolute() or '..' in p.parts: raise SystemExit('Unsafe Electron archive path')
    for member in z.infolist():
        mode = member.external_attr >> 16
        if mode and mode & 0o170000 not in (0, 0o100000, 0o040000): raise SystemExit('Unsafe Electron member type')
        # SUID executables cannot operate from a normal AppImage mount.
        # The unchanged source archive remains in the verified acquisition cache.
        if member.filename == 'chrome-sandbox': continue
        z.extract(member,dest)
for name in ['electron','chrome_crashpad_handler']:
    (dest/name).chmod(0o755)
expected=json.loads(pathlib.Path(sys.argv[3]).read_text())['electron']['version']
if (dest/'version').read_text().strip()!=expected: raise SystemExit('Unexpected playback runtime version')
pins=json.loads(pathlib.Path(sys.argv[4]).read_text())
for filename,key in [('electron','executableSha256'),('libffmpeg.so','ffmpegSha256')]:
    if hashlib.sha256((dest/filename).read_bytes()).hexdigest()!=pins[key]: raise SystemExit('Unexpected playback runtime executable hash')
# Keep Electron's unmodified default-app loader: it loads the explicit public
# application directory passed by AppRun. Removing it breaks graphical startup
# while an ELECTRON_RUN_AS_NODE headless check can still misleadingly pass.
PY
ELECTRON_RUN_AS_NODE=1 "$APPDIR/opt/electron/electron" "$APPDIR/opt/magentatv-tv/src/main.cjs" --check
cp "$ROOT/packaging/AppRun" "$APPDIR/AppRun"
cp "$ROOT/packaging/magentatv-tv-linux.desktop" "$APPDIR/org.steamdeckconsoleapps.MagentaTVLinux.desktop"
cp "$ROOT/packaging/magentatv-tv-linux.svg" "$APPDIR/magentatv-tv-linux.svg"
cp "$ROOT/packaging/magentatv-tv-linux.png" "$APPDIR/magentatv-tv-linux.png"
ln -s magentatv-tv-linux.png "$APPDIR/.DirIcon"
ln -s AppRun "$APPDIR/magentatv-tv-linux"
chmod 755 "$APPDIR/AppRun"
mkdir -p "$APPDIR/usr/share/metainfo" "$APPDIR/usr/share/applications"
cp "$ROOT/packaging/magentatv-tv-linux.appdata.xml" "$APPDIR/usr/share/metainfo/org.steamdeckconsoleapps.MagentaTVLinux.appdata.xml"
cp "$ROOT/packaging/magentatv-tv-linux.desktop" "$APPDIR/usr/share/applications/org.steamdeckconsoleapps.MagentaTVLinux.desktop"
mkdir -p "$APPDIR/usr/share/doc/magentatv-tv-linux"
cp "$ROOT/packaging/NOTICE.md" "$ROOT/packaging/tooling.json" "$APPDIR/usr/share/doc/magentatv-tv-linux/"

while IFS=$'\t' read -r file digest url; do
    override=
    if [[ -n ${RUNTIME_SOURCES_DIR:-} ]]; then override="$RUNTIME_SOURCES_DIR/$file"; fi
    sourcefile=$(download "$file" "$digest" "$url" "$override")
    cp "$sourcefile" "$WORK/runtime-sources/$file"
done < <(node - "$ROOT/packaging/tooling.json" <<'NODE'
for(const v of require(process.argv[2]).runtimeSources) console.log([v.filename,v.sha256,v.url].join('\t'));
NODE
)
cp "$ROOT/packaging/NOTICE.md" "$ROOT/packaging/tooling.json" "$WORK/runtime-sources/"
python3 - "$WORK/runtime-sources" "$APPDIR/usr/share/doc/magentatv-tv-linux" <<'PY'
import pathlib,sys,tarfile
source,dest=map(pathlib.Path,sys.argv[1:])
for archive in source.iterdir():
    if not archive.name.endswith(('.tar.gz','.tar.xz')): continue
    with tarfile.open(archive) as tar:
        for item in tar.getmembers():
            name=pathlib.PurePosixPath(item.name)
            if item.isfile() and len(name.parts)==2 and name.name.lower().startswith(('license','copying','lgpl')):
                (dest/(archive.name+'-'+name.name)).write_bytes(tar.extractfile(item).read())
PY

python3 - "$APPDIR" "$VERSION" "$REVISION" "$ROOT/packaging/tooling.json" <<'PY'
import json,pathlib,re,subprocess,sys
appdir=pathlib.Path(sys.argv[1]); tooling=json.loads(pathlib.Path(sys.argv[4]).read_text())
binary=appdir/'opt/electron/electron'
versions=subprocess.check_output(['readelf','--version-info',str(binary)],text=True)
glibc=sorted({tuple(map(int,v.split('.'))) for v in re.findall(r'GLIBC_(\d+(?:\.\d+)+)',versions)})
needed=subprocess.check_output(['readelf','-d',str(binary)],text=True)
libraries=sorted(set(re.findall(r'\(NEEDED\).*?\[(.*?)\]',needed)))
data={'version':sys.argv[2],'sourceRevision':sys.argv[3],'architecture':'x86_64',
 'electronVersion':tooling['electron']['electronVersion'],'runtimeDistribution':tooling['electron']['distribution'],
 'runtimeVersion':tooling['electron']['version'],'tooling':tooling,
 'minimumBinaryGlibc':'.'.join(map(str,glibc[-1])) if glibc else None,
 'hostLibraries':libraries,'originalWebAssetsIncluded':True,
 'steamDeckTested':False,'packagedPlaybackVerified':False,'sourceHostPlaybackConfirmed':True,'sourceHostMeasuredResolution':None,'sandboxDisabledByDefault':False,
 'sandboxMode':'Chromium namespaces by default; optional administrator-installed setuid helper',
 'bundledSetuidHelper':False}
staged=json.loads((appdir/'opt/magentatv-tv/package-manifest.json').read_text())
for key in ['credentialFree','bootstrapIncluded','containsAccountSession']: data[key]=staged[key]
provider=json.loads((appdir/'opt/magentatv-tv/src/provider-materials.json').read_text())
data['providerMaterials']={key:{k:v for k,v in provider[key].items() if k != 'files'} for key in ['frontend','config']}
data['providerMaterialsManifestSha256']=__import__('hashlib').sha256((appdir/'opt/magentatv-tv/src/provider-materials.json').read_bytes()).hexdigest()
data['providerAudit']=provider['audit']
data['manualFrontendImportRequired']=False
data['vendorFilesRelicensed']=False
(appdir/'opt/magentatv-tv/build-info.json').write_text(json.dumps(data,indent=2)+'\n')
PY
if command -v desktop-file-validate >/dev/null; then desktop-file-validate "$APPDIR/org.steamdeckconsoleapps.MagentaTVLinux.desktop"; fi
mkdir -p "$WORK/tool"
chmod 755 "$TOOL" "$RUNTIME"
(cd "$WORK/tool" && "$TOOL" --appimage-extract >/dev/null)
# Normalize inputs; SOURCE_DATE_EPOCH can be the source commit's timestamp.
find "$APPDIR" -exec touch -h -d "@$EPOCH" {} +
env -u SOURCE_DATE_EPOCH ARCH=x86_64 VERSION="$VERSION" "$WORK/tool/squashfs-root/AppRun" \
  --runtime-file "$RUNTIME" --comp zstd \
  --mksquashfs-opt -processors --mksquashfs-opt 2 \
  --mksquashfs-opt -mkfs-time --mksquashfs-opt "$EPOCH" \
  "$APPDIR" "$DIST/$NAME.AppImage"
chmod 755 "$DIST/$NAME.AppImage"
tar --sort=name --mtime="@$EPOCH" --owner=0 --group=0 --numeric-owner \
  -C "$WORK/runtime-sources" -c . | xz -T2 -3 > "$DIST/$NAME-runtime-sources.tar.xz"
cp "$APPDIR/opt/magentatv-tv/build-info.json" "$DIST/$NAME-build-info.json"
cp "$FRONTEND" "$DIST/${PROVIDER_FILES[0]}"
cp "$CONFIG" "$DIST/${PROVIDER_FILES[1]}"
cp "$ROOT/src/provider-materials.json" "$DIST/$NAME-provider-materials.json"
(cd "$DIST" && sha256sum "$NAME.AppImage" "$NAME-runtime-sources.tar.xz" "$NAME-build-info.json" "${PROVIDER_FILES[0]}" "${PROVIDER_FILES[1]}" "$NAME-provider-materials.json" > "$NAME-SHA256SUMS")
printf 'AppDir: %s\nAppImage: %s\n' "$APPDIR" "$DIST/$NAME.AppImage"

import { Application, ImageSource, Sprite, Texture } from 'pixi.js';
import { AtlasAttachmentLoader, SkeletonJson, Spine, SpineTexture, TextureAtlas } from '@esotericsoftware/spine-pixi-v8';
import { binaryVersion, inspectable, readBinary } from '../core/spine/binary.ts';
import { inspectSkeleton } from '../core/spine/skeleton.ts';
import { defaults, type Variant } from '../core/schemas/config.ts';
import { pageFile, requiredFile } from './files.ts';
import { fitPose, zoomAt } from './camera.ts';

/**
 * Owns decoded textures for one export. Releasing a preview never touches the input files.
 *
 * Владеет текстурами одного экспорта. Освобождение ресурсов не затрагивает исходные файлы.
 */
export const loadPreview = async (files: Map<string, File>, path: string, variant: Variant = defaults) => {
  const pages: { name: string; width: number; height: number; bytes: number }[] = [];
  let api: ReturnType<typeof inspectSkeleton> | undefined;
  const sources: ImageSource[] = [];
  let atlas: TextureAtlas | undefined;
  let view: Spine | Sprite | undefined;
  const dispose = () => {
    if (view instanceof Sprite) view.destroy({ texture: true });
    else view?.destroy();
    atlas?.dispose();
    for (const source of sources) {
      const bitmap = source.resource;
      source.destroy();
      if (bitmap instanceof ImageBitmap) bitmap.close();
    }
  };
  const image = async (file: File, pma: boolean) => {
    const resource = await createImageBitmap(file, {
      premultiplyAlpha: pma ? 'none' : 'premultiply', colorSpaceConversion: 'none',
    }).catch(() => { throw new Error('Cannot decode ' + file.name); });
    const source = new ImageSource({ resource, alphaMode: 'premultiplied-alpha' });
    sources.push(source);
    pages.push({ name: file.name, width: source.width, height: source.height, bytes: file.size });
    return source;
  };
  try {
    const file = requiredFile(files, path);
    let bytes = file.size;
    if (/\.png$/i.test(path)) {
      view = new Sprite(new Texture({ source: await image(file, false) }));
    } else {
      const atlasPath = variant?.atlas ?? path.replace(/\.[^.]+$/, '.atlas');
      const atlasFile = requiredFile(files, atlasPath);
      bytes += atlasFile.size;
      atlas = new TextureAtlas(await atlasFile.text());
      if (!atlas.pages.length) throw new Error('Empty atlas: ' + atlasPath);
      const binary = /\.skel$/i.test(path);
      const data = binary ? new Uint8Array(await file.arrayBuffer()) : JSON.parse(await file.text());
      const version = binary ? binaryVersion(data) : data?.skeleton?.spine;
      if (!/^4\.2\./.test(version)) throw new Error('Expected Spine 4.2, found ' + (version || 'unknown version'));
      for (const page of atlas.pages) {
        const png = pageFile(files, atlasPath, page.name);
        bytes += png.size;
        page.setTexture(SpineTexture.from(await image(png, page.pma)));
      }
      const skeletonData = binary ? readBinary(data, atlas) :
        new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(data);
      api = inspectSkeleton(binary ? inspectable(skeletonData) : data, path,
        variant, undefined, []);
      view = new Spine({ skeletonData, autoUpdate: false });
    }
    view.label = path;
    const spine = view instanceof Spine ? view : undefined;
    const clips = spine?.skeleton.data.animations ?? [];
    const skins = spine?.skeleton.data.skins.map(skin => skin.name) ?? [];
    return {
      view, spine, clips, skins, bytes, dispose,
      pages, api,
    };
  } catch (error) {
    dispose();
    throw error;
  }
};

export type Preview = Awaited<ReturnType<typeof loadPreview>>;

/**
 * Keeps the camera on the stage so pose changes cannot reset the viewport.
 *
 * Хранит трансформацию камеры на сцене, чтобы смена позы не сбрасывала вид.
 */
export const createViewport = async (host: HTMLElement, onZoom: (scale: number) => void) => {
  const app = new Application();
  await app.init({
    width: host.clientWidth, height: host.clientHeight, backgroundAlpha: 0,
    resolution: window.devicePixelRatio, autoDensity: true, antialias: true, autoStart: false,
  });
  host.appendChild(app.canvas);
  if (import.meta.env.DEV) {
    void import('@pixi/devtools').then(({ initDevtools }) => initDevtools({ app })).catch(console.warn);
  }
  const stage = app.stage;
  const render = () => app.render();
  let framed: Parameters<typeof fitPose>[2] | undefined;
  const move = (x: number, y: number) => {
    framed = undefined;
    stage.position.set(stage.x + x, stage.y + y);
    render();
  };
  const syncSize = () => {
    const { width, height } = app.screen;
    if (!host.clientWidth || !host.clientHeight) return;
    if (width === host.clientWidth && height === host.clientHeight) return;
    app.renderer.resize(host.clientWidth, host.clientHeight);
    if (framed) return apply(fitPose(app.screen.width, app.screen.height, framed));
    move((app.screen.width - width) / 2, (app.screen.height - height) / 2);
  };
  const resize = new ResizeObserver(syncSize);
  resize.observe(host);
  const apply = (camera: ReturnType<typeof fitPose>) => {
    stage.scale.set(camera.scale);
    stage.position.set(camera.x, camera.y);
    onZoom(camera.scale);
    render();
  };
  const zoom = (scale: number, x = app.screen.width / 2, y = app.screen.height / 2) => {
    framed = undefined;
    apply(zoomAt({ x: stage.x, y: stage.y, scale: stage.scale.x }, Math.max(0.01, Math.min(scale, 32)), x, y));
  };
  const fit = (asset: Preview) => {
    const bounds = asset.spine?.skeleton.getBoundsRect() ?? asset.view.getLocalBounds();
    framed = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    apply(fitPose(app.screen.width, app.screen.height, framed));
  };
  return {
    app, render, move, fit, zoom,
    show(asset: Preview) {
      syncSize();
      stage.addChild(asset.view);
      fit(asset);
    },
    destroy() {
      resize.disconnect();
      app.destroy(true);
    },
  };
};

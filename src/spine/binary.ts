import {
  AtlasAttachmentLoader, BinaryInput, MeshAttachment, RegionAttachment, SkeletonBinary,
  type SkeletonData, type TextureAtlas,
} from '@esotericsoftware/spine-core';

export const binaryVersion = (bytes: Uint8Array) => {
  if (bytes.length < 10 || bytes[8] < 2 || bytes[8] > 64 || bytes[8] + 8 > bytes.length) return null;
  const input = new BinaryInput(bytes);
  input.readInt32();
  input.readInt32();
  return input.readString();
};

export const readBinary = (bytes: Uint8Array, atlas: TextureAtlas) => {
  return new SkeletonBinary(new AtlasAttachmentLoader(atlas)).readSkeletonData(bytes);
};

export const inspectable = (data: SkeletonData) => {
  const skins = data.skins.map(skin => {
    const entries = Map.groupBy(skin.getAttachments(), entry => data.slots[entry.slotIndex].name);
    const attachments = Object.fromEntries([...entries].map(([slot, items]) => {
      const values = items.map(({ name, attachment }) => {
        if (!(attachment instanceof RegionAttachment || attachment instanceof MeshAttachment)) {
          return [name, { type: 'nonvisual' }];
        }
        const seq = attachment.sequence;
        const sequence = seq && { count: seq.regions.length, start: seq.start, digits: seq.digits };
        return [name, { path: attachment.path, sequence }];
      });
      return [slot, Object.fromEntries(values)];
    }));
    return { name: skin.name, attachments };
  });
  return {
    skeleton: { spine: data.version }, bones: data.bones, slots: data.slots, skins,
    ik: data.ikConstraints, transform: data.transformConstraints, path: data.pathConstraints,
    physics: data.physicsConstraints,
    events: Object.fromEntries(data.events.map(event => [event.name, {}])),
    animations: Object.fromEntries(data.animations.map(clip => [clip.name, {}])),
  };
};

import {
  AtlasAttachmentLoader, BinaryInput, MeshAttachment, RegionAttachment, SkeletonBinary,
  type SkeletonData, type TextureAtlas,
} from '@esotericsoftware/spine-core';

/**
 * Reads the Spine version after the two hash words. Returns null for an absent or implausible
 * short header.
 *
 * Читает версию Spine после двух частей хеша. Возвращает null, если заголовок отсутствует или его
 * длина некорректна.
 */
export const binaryVersion = (bytes: Uint8Array) => {
  if (bytes.length < 10 || bytes[8] < 2 || bytes[8] > 64 || bytes[8] + 8 > bytes.length) return null;
  const input = new BinaryInput(bytes);
  input.readInt32();
  input.readInt32();
  return input.readString();
};

/**
 * Decodes the binary skeleton with the real atlas loader. A missing region interrupts decoding.
 *
 * Декодирует бинарный скелет штатным загрузчиком атласа. При отсутствии региона разбор
 * прерывается.
 */
export const readBinary = (bytes: Uint8Array, atlas: TextureAtlas) => {
  return new SkeletonBinary(new AtlasAttachmentLoader(atlas)).readSkeletonData(bytes);
};

/**
 * Projects runtime data onto the fields used by static checks. Preserves skin and slot identity
 * and distinguishes image attachments from other types.
 *
 * Извлекает из данных среды воспроизведения поля для статических проверок. Сохраняет скин и слот,
 * отличает графические вложения от остальных.
 */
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

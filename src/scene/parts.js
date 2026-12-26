export const PARTS = {
  thyroid: [
    { name: 'Right lobe', note: 'Makes thyroid hormones', at: [-0.18, 14.9, 0.34], on: 'Thyroid' },
    { name: 'Isthmus', note: 'Joins the two lobes', at: [0, 14.76, 0.41], on: 'Thyroid' },
    { name: 'Left lobe', note: 'Makes thyroid hormones', at: [0.18, 14.9, 0.34], on: 'Thyroid' },
  ],
  heart: [
    { name: 'Right atrium', note: 'Takes in blood from the body', at: [-0.39, 13.13, 0.49], on: 'Heart' },
    { name: 'Right ventricle', note: 'Pumps blood to the lungs', at: [0.0, 12.65, 0.8], on: 'Heart' },
    { name: 'Aorta', note: 'Carries blood out to the body', at: [0.1, 13.73, 0.25], on: 'Coronaries' },
    { name: 'Left ventricle', note: 'Pumps blood to the body', at: [0.51, 12.48, 0.74], on: 'Heart' },
  ],
  liver: [
    { name: 'Right lobe', note: 'The larger part, on your right', at: [-0.74, 11.72, 0.61], on: 'Liver' },
    { name: 'Left lobe', note: 'The smaller part', at: [0.25, 11.81, 0.47], on: 'Liver' },
    { name: 'Gallbladder', note: 'Stores bile from the liver', at: [-0.63, 11.07, 0.52], on: 'Gallbladder' },
  ],
  pancreas: [
    { name: 'Head', note: 'Next to the small intestine', at: [-0.25, 10.7, 0.28], on: 'Pancreas' },
    { name: 'Body', note: 'Lies behind the stomach', at: [0.25, 11.03, 0.25], on: 'Pancreas' },
    { name: 'Tail', note: 'Reaches towards the spleen', at: [0.85, 11.29, -0.08], on: 'Pancreas' },
  ],
  kidneys: [
    { name: 'Right kidney', note: 'Filters blood, on your right', at: [-0.71, 10.83, -0.21], on: 'Kidneys' },
    { name: 'Left kidney', note: 'Usually sits a little higher', at: [0.71, 10.98, -0.2], on: 'Kidneys' },
  ],
  urinary: [
    { name: 'Kidney', note: 'Filters blood and makes urine', at: [0.71, 10.98, -0.2], on: 'Kidneys' },
    { name: 'Ureter', note: 'Carries urine to the bladder', at: [-0.42, 9.81, -0.2], on: 'Ureters' },
    { name: 'Bladder', note: 'Stores urine', at: [0.1, 9.11, 0.61], on: 'Bladder' },
  ],
  bones: [
    { name: 'Skull', note: 'Protects the brain', at: [-0.35, 16.95, 0.6], on: 'Bones' },
    { name: 'Ribs', note: 'Protect the heart and lungs', at: [0.95, 12.7, 0.45], on: 'Bones' },
    { name: 'Spine', note: 'Supports the body', at: [0, 10.9, -0.25], on: 'Bones' },
    { name: 'Hip bone', note: 'Joins the spine to the legs', at: [-1.1, 9.85, 0.16], on: 'Bones' },
    { name: 'Thigh bone', note: 'The longest bone', at: [1.08, 6.69, 0.15], on: 'Bones' },
    { name: 'Shin bone', note: 'Carries your weight', at: [-0.9, 3.47, 0.14], on: 'Bones' },
  ],
  blood: [
    { name: 'Vein (blue)', note: 'Brings blood back to the heart', at: [-0.02, 11.67, -0.26], on: 'Veins' },
    { name: 'Artery (red)', note: 'Carries blood from the heart', at: [0.12, 11.9, -0.28], on: 'Arteries' },
  ],
};

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BUILTIN_OPERATIONS = exports.BUILTIN_OPERATION_KEYS = exports.BUILTIN_CROPS = exports.BUILTIN_CROP_KEYS = void 0;
exports.builtinTypeByKey = builtinTypeByKey;
exports.BUILTIN_CROP_KEYS = [
    'wheat',
    'corn',
    'barley',
    'soybeans',
    'alfalfa',
    'fallow',
];
exports.BUILTIN_CROPS = [
    { key: 'wheat', label: 'Búza', color: '#c9a227' },
    { key: 'corn', label: 'Kukorica', color: '#2f855a' },
    { key: 'barley', label: 'Árpa', color: '#8b7355' },
    { key: 'soybeans', label: 'Szója', color: '#2b6cb0' },
    { key: 'alfalfa', label: 'Lucerna', color: '#5c6b3a' },
    { key: 'fallow', label: 'Borona', color: '#6b7280' },
];
exports.BUILTIN_OPERATION_KEYS = [
    'sowing',
    'fertilizing',
    'irrigation',
    'harvesting',
    'pesticide',
];
exports.BUILTIN_OPERATIONS = [
    { key: 'sowing', label: 'Vetés', color: '#3182ce' },
    { key: 'fertilizing', label: 'Trágyázás', color: '#38a169' },
    { key: 'irrigation', label: 'Öntözés', color: '#319795' },
    { key: 'harvesting', label: 'Aratás', color: '#805ad5' },
    { key: 'pesticide', label: 'Növényvédő', color: '#dd6b20' },
];
function builtinTypeByKey(list, key) {
    return list.find((b) => b.key === key) ?? null;
}
//# sourceMappingURL=builtin-types.js.map
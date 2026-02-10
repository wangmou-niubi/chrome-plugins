/**
 * Serializer - Utility for serializing complex objects
 * 
 * Handles circular references, DOM elements, Error objects, and other
 * non-JSON-serializable values.
 */
class Serializer {
  /**
   * Serialize a value with circular reference handling
   * @param {any} value - Value to serialize
   * @param {number} maxDepth - Maximum depth to traverse (default: 10)
   * @returns {Object} Serialized representation
   */
  static serialize(value, maxDepth = 10) {
    const seen = new WeakSet();
    
    function serializeValue(val, depth = 0) {
      // Check depth limit
      if (depth > maxDepth) {
        return { type: 'max-depth', preview: '[Max Depth Reached]' };
      }

      // Handle null and undefined
      if (val === null) {
        return { type: 'null', value: null };
      }
      if (val === undefined) {
        return { type: 'undefined', value: undefined };
      }

      // Handle primitives
      const primitiveType = typeof val;
      if (primitiveType === 'string' || primitiveType === 'number' || primitiveType === 'boolean') {
        return { type: primitiveType, value: val };
      }

      // Handle functions
      if (primitiveType === 'function') {
        return {
          type: 'function',
          name: val.name || 'anonymous',
          preview: val.toString().substring(0, 100)
        };
      }

      // Handle symbols
      if (primitiveType === 'symbol') {
        return { type: 'symbol', preview: val.toString() };
      }

      // Check for circular reference
      if (typeof val === 'object' && seen.has(val)) {
        return { type: 'circular', preview: '[Circular Reference]' };
      }

      // Add to seen set
      if (typeof val === 'object') {
        seen.add(val);
      }

      // Handle Error objects
      if (val instanceof Error) {
        return {
          type: 'error',
          name: val.name,
          message: val.message,
          stack: val.stack,
          ...Object.getOwnPropertyNames(val).reduce((acc, key) => {
            if (key !== 'name' && key !== 'message' && key !== 'stack') {
              acc[key] = serializeValue(val[key], depth + 1);
            }
            return acc;
          }, {})
        };
      }

      // Handle DOM elements
      if (val instanceof Element) {
        return {
          type: 'dom',
          tagName: val.tagName.toLowerCase(),
          id: val.id || undefined,
          className: val.className || undefined,
          path: Serializer.getElementPath(val)
        };
      }

      // Handle Date objects
      if (val instanceof Date) {
        return {
          type: 'date',
          value: val.toISOString(),
          timestamp: val.getTime()
        };
      }

      // Handle RegExp objects
      if (val instanceof RegExp) {
        return {
          type: 'regexp',
          source: val.source,
          flags: val.flags
        };
      }

      // Handle Arrays
      if (Array.isArray(val)) {
        return {
          type: 'array',
          length: val.length,
          value: val.map(item => serializeValue(item, depth + 1))
        };
      }

      // Handle plain objects
      if (val.constructor === Object || val.constructor === undefined) {
        const serialized = { type: 'object', value: {} };
        for (const key in val) {
          if (val.hasOwnProperty(key)) {
            serialized.value[key] = serializeValue(val[key], depth + 1);
          }
        }
        return serialized;
      }

      // Handle other objects (with constructor)
      return {
        type: 'object',
        constructor: val.constructor.name,
        preview: Object.prototype.toString.call(val)
      };
    }

    return serializeValue(value);
  }

  /**
   * Get CSS selector path for a DOM element
   * @param {Element} element
   * @returns {string}
   */
  static getElementPath(element) {
    if (!element) return '';

    const path = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let selector = current.tagName.toLowerCase();

      if (current.id) {
        selector += `#${current.id}`;
        path.unshift(selector);
        break; // ID is unique, stop here
      }

      if (current.className) {
        const classes = current.className.trim().split(/\s+/).join('.');
        if (classes) {
          selector += `.${classes}`;
        }
      }

      // Add nth-child if needed for uniqueness
      if (current.parentElement) {
        const siblings = Array.from(current.parentElement.children);
        const index = siblings.indexOf(current);
        if (siblings.filter(s => s.tagName === current.tagName).length > 1) {
          selector += `:nth-child(${index + 1})`;
        }
      }

      path.unshift(selector);
      current = current.parentElement;

      // Limit path length
      if (path.length > 10) break;
    }

    return path.join(' > ');
  }

  /**
   * Deserialize a serialized value back to its original form (where possible)
   * @param {Object} serialized - Serialized representation
   * @returns {any}
   */
  static deserialize(serialized) {
    if (!serialized || typeof serialized !== 'object') {
      return serialized;
    }

    switch (serialized.type) {
      case 'null':
        return null;
      case 'undefined':
        return undefined;
      case 'string':
      case 'number':
      case 'boolean':
        return serialized.value;
      case 'date':
        return new Date(serialized.value);
      case 'regexp':
        return new RegExp(serialized.source, serialized.flags);
      case 'array':
        return serialized.value.map(item => Serializer.deserialize(item));
      case 'object':
        if (serialized.value) {
          const obj = {};
          for (const key in serialized.value) {
            obj[key] = Serializer.deserialize(serialized.value[key]);
          }
          return obj;
        }
        return serialized;
      case 'error':
        const error = new Error(serialized.message);
        error.name = serialized.name;
        error.stack = serialized.stack;
        return error;
      case 'function':
      case 'symbol':
      case 'dom':
      case 'circular':
      case 'max-depth':
        // These cannot be fully deserialized
        return serialized;
      default:
        return serialized;
    }
  }

  /**
   * Create a deep clone of an object (handling circular references)
   * @param {any} obj
   * @returns {any}
   */
  static deepClone(obj) {
    const serialized = Serializer.serialize(obj);
    return Serializer.deserialize(serialized);
  }

  /**
   * Estimate the size of a serialized object in bytes
   * @param {any} obj
   * @returns {number}
   */
  static estimateSize(obj) {
    try {
      return JSON.stringify(Serializer.serialize(obj)).length;
    } catch (error) {
      console.error('[Serializer] Failed to estimate size:', error);
      return 0;
    }
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Serializer;
}

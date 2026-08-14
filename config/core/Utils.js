/* =========================================================
   GAMESBASIC
   Archivo: config/core/Utils.js

   Funciones generales reutilizables.
   ========================================================= */


/* =========================================================
   GENERAR ID
   ========================================================= */

export function generateId(
    prefix = ""
) {

    const random =
        crypto?.randomUUID
            ? crypto.randomUUID()
            : createFallbackId();

    return `${prefix}${random}`;
}


function createFallbackId() {

    const time =
        Date.now().toString(36);

    const random =
        Math.random()
            .toString(36)
            .slice(2, 12);

    return `${time}-${random}`;
}


/* =========================================================
   NORMALIZAR NOMBRE
   ========================================================= */

export function normalizeUsername(
    username = ""
) {

    return String(username)

        .trim()

        .replace(
            /\s+/g,
            " "
        )

        .toLocaleLowerCase(
            "es"
        );
}


/* =========================================================
   LIMPIAR NOMBRE VISUAL
   ========================================================= */

export function cleanUsername(
    username = ""
) {

    return String(username)

        .trim()

        .replace(
            /\s+/g,
            " "
        );
}


/* =========================================================
   ESCAPAR HTML
   ========================================================= */

export function escapeHTML(
    value = ""
) {

    const div =
        document.createElement(
            "div"
        );

    div.textContent =
        String(value);

    return div.innerHTML;
}


/* =========================================================
   CLAMP
   ========================================================= */

export function clamp(
    value,
    min,
    max
) {

    const number =
        Number(value);

    if (
        Number.isNaN(number)
    ) {

        return min;

    }

    return Math.min(
        max,
        Math.max(
            min,
            number
        )
    );
}


/* =========================================================
   ESPERAR
   ========================================================= */

export function sleep(
    milliseconds = 0
) {

    return new Promise(
        resolve => {

            setTimeout(
                resolve,
                milliseconds
            );

        }
    );
}


/* =========================================================
   DEBOUNCE
   ========================================================= */

export function debounce(
    callback,
    delay = 250
) {

    let timer = null;


    return function (
        ...args
    ) {

        clearTimeout(
            timer
        );


        timer =
            setTimeout(
                () => {

                    callback.apply(
                        this,
                        args
                    );

                },
                delay
            );

    };
}


/* =========================================================
   THROTTLE
   ========================================================= */

export function throttle(
    callback,
    delay = 250
) {

    let waiting = false;


    return function (
        ...args
    ) {

        if (waiting) {

            return;

        }


        waiting = true;


        callback.apply(
            this,
            args
        );


        setTimeout(
            () => {

                waiting = false;

            },
            delay
        );

    };
}


/* =========================================================
   COPIA PROFUNDA
   ========================================================= */

export function deepClone(
    value
) {

    if (
        typeof structuredClone
        === "function"
    ) {

        return structuredClone(
            value
        );

    }


    return JSON.parse(
        JSON.stringify(
            value
        )
    );
}


/* =========================================================
   JSON SEGURO
   ========================================================= */

export function safeJSONParse(
    value,
    fallback = null
) {

    try {

        return JSON.parse(
            value
        );

    }
    catch {

        return fallback;

    }
}


/* =========================================================
   FECHA
   ========================================================= */

export function formatDate(
    timestamp,
    locale = "es-PE"
) {

    if (!timestamp) {

        return "-";

    }


    const date =
        new Date(
            timestamp
        );


    if (
        Number.isNaN(
            date.getTime()
        )
    ) {

        return "-";

    }


    return date.toLocaleString(
        locale,
        {
            dateStyle:
                "medium",

            timeStyle:
                "short"
        }
    );
}


/* =========================================================
   BYTES
   ========================================================= */

export function formatBytes(
    bytes = 0,
    decimals = 1
) {

    const size =
        Number(bytes) || 0;


    if (size <= 0) {

        return "0 B";

    }


    const units = [
        "B",
        "KB",
        "MB",
        "GB",
        "TB"
    ];


    const index =
        Math.min(
            Math.floor(
                Math.log(size)
                /
                Math.log(1024)
            ),
            units.length - 1
        );


    const value =
        size
        /
        Math.pow(
            1024,
            index
        );


    return (
        value.toFixed(
            index === 0
                ? 0
                : decimals
        )
        +
        " "
        +
        units[index]
    );
}


/* =========================================================
   OBJETO SIMPLE
   ========================================================= */

export function isPlainObject(
    value
) {

    return (
        value !== null
        &&
        typeof value === "object"
        &&
        !Array.isArray(value)
    );
}


/* =========================================================
   MEZCLA PROFUNDA SIMPLE
   ========================================================= */

export function mergeObjects(
    base,
    incoming
) {

    const result =
        deepClone(
            base
        );


    if (
        !isPlainObject(
            incoming
        )
    ) {

        return result;

    }


    for (
        const [
            key,
            value
        ]
        of Object.entries(
            incoming
        )
    ) {

        if (
            isPlainObject(value)
            &&
            isPlainObject(
                result[key]
            )
        ) {

            result[key] =
                mergeObjects(
                    result[key],
                    value
                );

        }
        else {

            result[key] =
                deepClone(
                    value
                );

        }

    }


    return result;
}


/* =========================================================
   ID DE INSTALACIÓN SIMPLE
   ========================================================= */

export function createInstallationId() {

    return generateId(
        "gb_install_"
    );
}
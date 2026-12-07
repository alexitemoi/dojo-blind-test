import { mkdir, readFile, writeFile } from "fs/promises";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log('Generating Spotify client from OpenApi spec file...\n')
  await mkdir(targetDirectory, { recursive: true }); 

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {
  console.log(`Generating type ${typeName}...`);

  const imports = [];
  const generatedCode = getGeneratedCode(typeName, typeSchema, imports);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema, imports) {
  const generatedType = getGeneratedType(typeSchema, imports);

  const importsCode = imports
    .map((importedType) => `import { ${importedType} } from "./${importedType}";`)
    .join("\n");

  return `${importsCode}\n\nexport type ${typeName} = ${generatedType};`;
}

function getGeneratedType(typeSchema, imports) {
  if (typeSchema.$ref) {
    const refName = typeSchema.$ref.split("/").pop();

    if (!imports.includes(refName)) {
      imports.push(refName);
    }

    return refName;
  }

  if (typeSchema.allOf) {
    const subTypes = typeSchema.allOf.map((subSchema) =>
      getGeneratedType(subSchema, imports)
    );

    return subTypes.join(" & ");
  }

  if (typeSchema.oneOf) {
    const unionTypes = typeSchema.oneOf.map((subSchema) =>
      getGeneratedType(subSchema, imports)
    );

    return `(${unionTypes.join(" | ")})`;
  }

  if (typeSchema.enum) {
    const enumValues = typeSchema.enum.map((value) =>
      typeof value === "string" ? `"${value}"` : value
    );

    return enumValues.join(" | ");
  }

  const schemaType = typeSchema.type;

  switch (schemaType) {
    case "number":
    case "integer":
      return "number";
    case "string":
      return "string";
    case "boolean":
      return "boolean";
    case "array":
      if (!typeSchema.items) {
        return "";
      }

      const itemType = getGeneratedType(typeSchema.items, imports);

      return `${itemType}[]`;
    case "object":
      if (!typeSchema.properties) {
        return "";
      }

      const required = typeSchema.required ?? [];

      const properties = Object.entries(typeSchema.properties).map(
        ([propertyName, propertySchema]) => {
          const isRequired = required.includes(propertyName);
          const optionalMarker = isRequired ? "" : "?";

          return `${propertyName}${optionalMarker}: ${getGeneratedType(propertySchema, imports)};`;
        }
      );

      return `{\n  ${properties.join("\n  ")}\n}`;
    default:
      return "";
  }
}

generateSpotifyClient();
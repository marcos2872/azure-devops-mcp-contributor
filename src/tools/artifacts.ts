// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebApi } from "azure-devops-node-api";
import { z } from "zod";

const ARTIFACT_TOOLS = {
    list_feeds: "artifacts_list_feeds",
    list_packages: "artifacts_list_packages",
    get_package_version: "artifacts_get_package_version",
};

function configureArtifactsTools(server: McpServer, tokenProvider: () => Promise<string>, connectionProvider: () => Promise<WebApi>) {

    const getPackagingBaseUrl = async (connection: WebApi, project: string): Promise<string> => {
        // Best effort to determine the correct base URL for Packaging APIs.
        // Usually it is https://feeds.dev.azure.com/{organization}/

        const serverUrl = connection.serverUrl;
        const url = new URL(serverUrl);

        // If hosted on dev.azure.com, switch to feeds.dev.azure.com
        if (url.hostname === "dev.azure.com") {
            url.hostname = "feeds.dev.azure.com";
        } else if (url.hostname.endsWith(".visualstudio.com")) {
            // visualstudio.com usually keeps the same usage or uses distinct domains, 
            // but for simplicity we'll try to use the base URL + _apis/packaging
            // However, often it is {org}.pkgs.visualstudio.com
            const parts = url.hostname.split('.');
            if (parts[0] !== 'pkgs') {
                url.hostname = parts[0] + '.pkgs.' + parts.slice(1).join('.');
            }
        }

        // Remove trailing slash
        let baseUrl = url.toString().replace(/\/$/, "");

        // Append project if provided (feeds can be project-scoped)
        // Note: Organization-scoped feeds don't need project, but checking project feeds is common.
        // We will assume the tool is used in context of a project if provided.
        // The API pattern is GET https://feeds.dev.azure.com/{organization}/{project}/_apis/packaging/feeds

        // connection.serverUrl includes organization? 
        // usually https://dev.azure.com/{org}/

        // If project is provided, inject it.
        if (project) {
            baseUrl = `${baseUrl}/${project}`;
        }

        return baseUrl;
    };

    server.tool(
        ARTIFACT_TOOLS.list_feeds,
        "List (Azure Artifacts) feeds in a project.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            top: z.number().optional().describe("Number of feeds to return."),
            role: z.enum(["administrator", "contributor", "reader"]).optional().describe("Filter by role."),
        },
        async ({ project, top, role }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                let url = await getPackagingBaseUrl(connection, project);
                url += `/_apis/packaging/feeds?api-version=7.1`;

                if (top) url += `&$top=${top}`;
                if (role) url += `&role=${role}`;

                const response = await fetch(url, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error fetching feeds: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                const data = await response.json();

                return {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error listing feeds: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        ARTIFACT_TOOLS.list_packages,
        "List packages in a specific feed.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            feedId: z.string().describe("The name or ID of the feed."),
            protocolType: z.string().optional().describe("Filter by protocol type (e.g., 'NuGet', 'Npm', 'Maven')."),
            packageNameQuery: z.string().optional().describe("Filter by package name."),
            top: z.number().optional().describe("Number of packages to return."),
            includeDeleted: z.boolean().optional().describe("Include deleted packages."),
        },
        async ({ project, feedId, protocolType, packageNameQuery, top, includeDeleted }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                let url = await getPackagingBaseUrl(connection, project);
                url += `/_apis/packaging/feeds/${encodeURIComponent(feedId)}/packages?api-version=7.1`;

                if (protocolType) url += `&protocolType=${protocolType}`;
                if (packageNameQuery) url += `&packageNameQuery=${encodeURIComponent(packageNameQuery)}`;
                if (top) url += `&$top=${top}`;
                if (includeDeleted) url += `&includeDeleted=${includeDeleted}`;

                const response = await fetch(url, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error fetching packages: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                const data = await response.json();

                return {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error listing packages: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        ARTIFACT_TOOLS.get_package_version,
        "Get a specific package version details.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            feedId: z.string().describe("The name or ID of the feed."),
            packageId: z.string().describe("The ID of the package."),
            versionId: z.string().describe("The ID of the package version."),
            includeSesssionId: z.boolean().optional().describe("Include session ID."),
        },
        async ({ project, feedId, packageId, versionId, includeSesssionId }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                let url = await getPackagingBaseUrl(connection, project);
                url += `/_apis/packaging/feeds/${encodeURIComponent(feedId)}/packages/${encodeURIComponent(packageId)}/versions/${encodeURIComponent(versionId)}?api-version=7.1`;

                if (includeSesssionId) url += `&includeSesssionId=${includeSesssionId}`;

                const response = await fetch(url, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error fetching package version: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                const data = await response.json();

                return {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error fetching package version: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

}

export { ARTIFACT_TOOLS, configureArtifactsTools };

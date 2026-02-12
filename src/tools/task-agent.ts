// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebApi } from "azure-devops-node-api";
import { z } from "zod";

const TASK_AGENT_TOOLS = {
    endpoints_list: "task_agent_list_endpoints",
    endpoints_create: "task_agent_create_endpoint",
    endpoints_delete: "task_agent_delete_endpoint",
    variable_groups_list: "task_agent_list_variable_groups",
    variable_groups_get: "task_agent_get_variable_group",
    variable_groups_create_or_update: "task_agent_create_or_update_variable_group",
};

function configureTaskAgentTools(server: McpServer, tokenProvider: () => Promise<string>, connectionProvider: () => Promise<WebApi>) {
    server.tool(
        TASK_AGENT_TOOLS.endpoints_list,
        "List service connections (endpoints) in a project.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            type: z.string().optional().describe("Filter by service connection type (e.g., 'GitHub', 'AzureRM')."),
            authSchemes: z.array(z.string()).optional().describe("Filter by authentication schemes."),
            endpointNames: z.array(z.string()).optional().describe("Filter by endpoint names."),
        },
        async ({ project, type, authSchemes, endpointNames }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                let url = `${connection.serverUrl}/${project}/_apis/serviceendpoint/endpoints?api-version=7.1`;

                if (type) url += `&type=${type}`;
                if (authSchemes && authSchemes.length > 0) url += `&authSchemes=${authSchemes.join(',')}`;
                if (endpointNames && endpointNames.length > 0) url += `&endpointNames=${endpointNames.join(',')}`;

                const response = await fetch(url, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error fetching service endpoints: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                const data = await response.json();

                return {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error fetching service endpoints: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        TASK_AGENT_TOOLS.endpoints_create,
        "Create a new service connection.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            name: z.string().describe("The name of the service connection."),
            type: z.string().describe("The type of service connection (e.g., 'GitHub', 'AzureRM')."),
            url: z.string().describe("The URL of the service connection."),
            authorization: z.object({
                parameters: z.record(z.string(), z.string()).describe("Authorization parameters (e.g., 'accessToken')."),
                scheme: z.string().describe("Authorization scheme (e.g., 'Token', 'ServicePrincipal')."),
            }).describe("Authorization data for the connection."),
            data: z.record(z.string(), z.string()).optional().describe("Additional data for the connection."),
            description: z.string().optional().describe("Description of the service connection."),
        },
        async ({ project, name, type, url, authorization, data, description }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                const endpointUrl = `${connection.serverUrl}/${project}/_apis/serviceendpoint/endpoints?api-version=7.1`;

                const payload = {
                    name,
                    type,
                    url,
                    authorization,
                    data,
                    description,
                    isReady: true
                };

                const response = await fetch(endpointUrl, {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error creating service endpoint: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                const result = await response.json();

                return {
                    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error creating service endpoint: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        TASK_AGENT_TOOLS.endpoints_delete,
        "Delete a service connection.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            endpointId: z.string().describe("The ID of the service connection to delete."),
            deep: z.boolean().default(true).describe("Whether to delete invalid references."),
        },
        async ({ project, endpointId, deep }) => {
            try {
                const connection = await connectionProvider();
                const token = await tokenProvider();

                const url = `${connection.serverUrl}/${project}/_apis/serviceendpoint/endpoints/${endpointId}?deep=${deep}&api-version=7.1`;

                const response = await fetch(url, {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    }
                });

                if (!response.ok) {
                    const text = await response.text();
                    return { content: [{ type: "text", text: `Error deleting service endpoint: ${response.status} ${response.statusText} - ${text}` }], isError: true };
                }

                return {
                    content: [{ type: "text", text: `Successfully deleted service endpoint ${endpointId}.` }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error deleting service endpoint: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        TASK_AGENT_TOOLS.variable_groups_list,
        "List variable groups in a project.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            groupName: z.string().optional().describe("Filter by variable group name."),
            actionFilter: z.enum(["None", "Manage", "Use"]).default("None").describe("Filter by action."),
            top: z.number().optional().describe("Number of variable groups to return."),
            skip: z.number().optional().describe("Number of variable groups to skip."),
        },
        async ({ project, groupName, top, skip }) => {
            try {
                const connection = await connectionProvider();
                const taskAgentApi = await connection.getTaskAgentApi();

                // @ts-ignore: Argument of type 'string' is not assignable to parameter of type 'VariableGroupActionFilter'.
                const groups = await taskAgentApi.getVariableGroups(project, groupName, undefined, top, skip);

                return {
                    content: [{ type: "text", text: JSON.stringify(groups, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error listing variable groups: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        TASK_AGENT_TOOLS.variable_groups_get,
        "Get a specific variable group details.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            groupId: z.number().describe("The ID of the variable group."),
        },
        async ({ project, groupId }) => {
            try {
                const connection = await connectionProvider();
                const taskAgentApi = await connection.getTaskAgentApi();

                const group = await taskAgentApi.getVariableGroup(project, groupId);

                return {
                    content: [{ type: "text", text: JSON.stringify(group, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error fetching variable group: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

    server.tool(
        TASK_AGENT_TOOLS.variable_groups_create_or_update,
        "Create or update a variable group.",
        {
            project: z.string().describe("The name or ID of the Azure DevOps project."),
            name: z.string().describe("Name of the variable group."),
            description: z.string().optional().describe("Description of the variable group."),
            variables: z.record(z.string(), z.object({
                value: z.string().optional(),
                isSecret: z.boolean().optional(),
                isReadOnly: z.boolean().optional()
            })).describe("Variables to set in the group."),
            groupId: z.number().optional().describe("ID of the variable group to update. If not provided, a new group is created."),
        },
        async ({ project, name, description, variables, groupId }) => {
            try {
                const connection = await connectionProvider();
                const taskAgentApi = await connection.getTaskAgentApi();

                const groupParameters: any = {
                    name,
                    description,
                    variables,
                    type: "Vsts",
                    variableGroupProjectReferences: [
                        {
                            name,
                            description,
                            projectReference: {
                                name: project
                            }
                        }
                    ]
                };

                let result;
                if (groupId) {
                    result = await taskAgentApi.updateVariableGroup(groupParameters, groupId);
                } else {
                    result = await taskAgentApi.addVariableGroup(groupParameters);
                }

                return {
                    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
                };
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                return {
                    content: [{ type: "text", text: `Error managing variable group: ${errorMessage}` }],
                    isError: true,
                };
            }
        }
    );

}

export { TASK_AGENT_TOOLS, configureTaskAgentTools };

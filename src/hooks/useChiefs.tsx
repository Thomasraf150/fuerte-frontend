"use client"

import { useEffect, useState } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import ChiefQueryMutations from '@/graphql/ChiefQueryMutations';
import { graphqlFetch } from '@/utils/graphqlFetch';

import { DataChief } from '@/utils/DataTypes';
import { toast } from '@/utils/notify';
const useChiefs = () => {

  const { GET_CHIEF_QUERY,
          SAVE_CHIEF_MUTATION,
          UPDATE_CHIEF_MUTATION,
          DELETE_CHIEF_MUTATION } = ChiefQueryMutations;
  
  const [dataChief, setDataChief] = useState<DataChief[] | undefined>(undefined);
  const [chiefPaginator, setChiefPaginator] = useState<any>(undefined);
  const [chiefLoading, setChiefLoading] = useState<boolean>(false);
  const [chiefFetchLoading, setChiefFetchLoading] = useState<boolean>(false);
  // Function to fetchdata
  const fetchDataChief = async (first: number, page: number) => {
    setChiefFetchLoading(true);
    try {
      const result = await graphqlFetch(GET_CHIEF_QUERY, {
        first,
        page,
        orderBy: [{ column: "id", order: 'DESC' }],
      });
      setDataChief(result.data.getChief.data);
      // Expose paginatorInfo so the list can drive server-side pagination
      // (previously discarded, so only the first 10 chiefs were ever reachable).
      setChiefPaginator(result.data.getChief.paginatorInfo);
    } catch (error) {
      console.error('fetchDataChief error:', error);
    } finally {
      setChiefFetchLoading(false);
    }
  };

  const onSubmitChief: SubmitHandler<DataChief> = async (data) => {
    setChiefLoading(true);
    try {
      const storedAuthStore = localStorage.getItem('authStore') ?? '{}';
      const userData = JSON.parse(storedAuthStore)['state'];

      let mutation;
      let variables: { input: any } = {
        input: {
          name: data.name,
          address: data.address,
          contact_no: data.contact_no,
          email: data.email,
          user_id: userData?.user?.id
        },
      };

      if (data.id) {
        mutation = UPDATE_CHIEF_MUTATION;
        variables.input.id = data.id;
      } else {
        mutation = SAVE_CHIEF_MUTATION;
      }

      const result = await graphqlFetch(mutation, variables);

      // Handle GraphQL errors
      if (result.errors) {
        toast.error(result.errors[0].message);
        return { success: false, error: result.errors[0].message };
      }

      // Check for successful creation/update
      if (result.data?.createChief || result.data?.updateChief) {
        const responseData = result.data.createChief || result.data.updateChief;
        toast.success("Chief saved successfully!");
        return { success: true, data: responseData };
      }

      toast.success("Chief saved successfully!");
      return { success: true };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error occurred';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setChiefLoading(false);
    }
  };
  
  const handleDeleteChief = async (data: any) => {
    let variables: { input: any } = {
      input: {
        id: data.id,
        is_deleted: 1,
      },
    };
    
    try {
      const result = await graphqlFetch(DELETE_CHIEF_MUTATION, variables);
      if (result.errors) {
        toast.error(result.errors[0]?.message || 'Failed to delete chief');
        return;
      }
      toast.success("Chief is Deleted!");
    } catch (error) {
      console.error('handleDeleteChief error:', { id: data.id, error });
      toast.error('Network error occurred');
    }
  };

   // Fetch data on component mount if id exists
  useEffect(() => {
    fetchDataChief(10, 1);
  }, []);

  return {
    fetchDataChief,
    dataChief,
    chiefPaginator,
    onSubmitChief,
    handleDeleteChief,
    chiefLoading,
    chiefFetchLoading
  };
};

export default useChiefs;